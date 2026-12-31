import 'package:pler_to_pler_app/widgets/coach_portrait.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/trainer_library_screen.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_ui.dart';

/// Real booking detail for either participant: status timeline, actions,
/// receipt, calendar, directions, reschedule, and participant-only messages.
class MarketplaceBookingDetailScreen extends StatefulWidget {
  const MarketplaceBookingDetailScreen({super.key, required this.bookingId, this.initial, this.service});
  final String bookingId;
  final MarketplaceBooking? initial;
  final MarketplaceService? service;
  @override
  State<MarketplaceBookingDetailScreen> createState() => _State();
}

class _State extends State<MarketplaceBookingDetailScreen> {
  late final MarketplaceService _svc = widget.service ?? MarketplaceService.instance;
  MarketplaceBooking? _b;
  final _coachPhotos = <String, Future<List<String>>>{};
  BookingThread? _thread;
  String? _error, _threadError;
  bool _busy = false, _sending = false;
  final _msg = TextEditingController();

  @override
  void initState() {
    super.initState();
    _b = widget.initial;
    _load();
  }

  @override
  void dispose() {
    _msg.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final b = await _svc.booking(widget.bookingId);
      if (mounted) setState(() => _b = b);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
    _loadThread();
  }

  Future<void> _loadThread() async {
    try {
      final t = await _svc.messages(widget.bookingId);
      if (mounted) setState(() {
        _thread = t;
        _threadError = null;
      });
    } catch (e) {
      if (mounted) setState(() => _threadError = e.toString());
    }
  }

  Future<void> _setStatus(String s) async {
    if (s == 'cancelled' || s == 'rejected') {
      final ok = await Get.dialog<bool>(AlertDialog(
        title: Text(s == 'cancelled' ? 'Cancel this booking?' : 'Decline this request?'),
        content: const Text('This cannot be undone.'),
        actions: [
          TextButton(onPressed: () => Get.back(result: false), child: const Text('Keep')),
          TextButton(onPressed: () => Get.back(result: true), child: Text('Confirm', style: TextStyle(color: MP.brand))),
        ],
      ));
      if (ok != true) return;
    }
    setState(() => _busy = true);
    try {
      final b = await _svc.setStatus(widget.bookingId, s);
      if (mounted) setState(() => _b = b);
    } catch (e) {
      showMpError(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _consent(bool v) async {
    setState(() => _busy = true);
    try {
      final b = await _svc.setConsent(widget.bookingId, v);
      if (mounted) setState(() => _b = b);
    } catch (e) {
      showMpError(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _reschedule(MarketplaceBooking b) async {
    setState(() => _busy = true);
    MarketplaceTrainer? t;
    try {
      t = await _svc.trainer(b.trainerId);
    } catch (e) {
      showMpError(e);
    }
    if (mounted) setState(() => _busy = false);
    if (t == null) return;
    final now = DateTime.now().toUtc();
    final slots = (t.offering?.slots ?? const <MarketplaceSlot>[])
        .where((s) => s.available && s.id != null && s.id != b.slotId && s.mode == b.mode && s.startsAt.isAfter(now))
        .toList()
      ..sort((a, c) => a.startsAt.compareTo(c.startsAt));
    final picked = await Get.bottomSheet<MarketplaceSlot>(
      Container(
        constraints: const BoxConstraints(maxHeight: 460),
        decoration: const BoxDecoration(color: MP.card, borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
        padding: const EdgeInsets.all(18),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Pick a new time', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
          const Text('The trainer will need to accept the new time.', style: TextStyle(color: MP.muted)),
          const SizedBox(height: 10),
          if (slots.isEmpty) const Text('No other open times for this session mode.'),
          Expanded(
            child: ListView(children: [
              for (final s in slots)
                ListTile(
                  leading: Icon(Icons.schedule_rounded, color: MP.brand),
                  title: Text(fmtDate(s.startsAt)),
                  subtitle: Text(fmtRange(s.startsAt, s.endsAt)),
                  onTap: () => Get.back(result: s),
                ),
            ]),
          ),
        ]),
      ),
    );
    if (picked == null) return;
    setState(() => _busy = true);
    try {
      final nb = await _svc.reschedule(b.id, picked.id!);
      if (mounted) setState(() => _b = nb);
    } catch (e) {
      showMpError(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _receipt() async {
    try {
      final r = await _svc.receipt(widget.bookingId);
      await Get.dialog(AlertDialog(
        title: const Text('Booking record'),
        content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Booking ${r.bookingId}'),
          if (r.sandbox) const Text('Sandbox • No real payment'),
          Text('Created ${fmtDate(r.createdAt)} ${fmtTime(r.createdAt)}'),
          const SizedBox(height: 8),
          Text('Session: ${formatCents(r.priceCents, r.currency)}'),
          Text('Fee: ${formatCents(r.feeCents, r.currency)}'),
          Text('Total: ${formatCents(r.totalCents, r.currency)}', style: const TextStyle(fontWeight: FontWeight.w800)),
          const SizedBox(height: 8),
          Text('Payment: ${paymentStatusLabel(r.paymentStatus)}'),
          if (r.refundedCents > 0) ...[
            Text('Refunded: ${formatCents(r.refundedCents, r.currency)}'),
            Text('Net paid: ${formatCents(r.netCents, r.currency)}'),
          ],
        ]),
        actions: [TextButton(onPressed: () => Get.back(), child: const Text('Close'))],
      ));
    } catch (e) {
      showMpError(e);
    }
  }

  Future<void> _send() async {
    final text = _msg.text.trim();
    if (text.isEmpty) return;
    setState(() => _sending = true);
    try {
      final m = await _svc.sendMessage(widget.bookingId, text);
      _msg.clear();
      if (mounted && _thread != null) {
        setState(() => _thread = BookingThread(messages: [..._thread!.messages, m], currentUserId: _thread!.currentUserId));
      } else {
        await _loadThread();
      }
    } catch (e) {
      showMpError(e);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final b = _b;
    return PearlScaffold(
      backgroundColor: MP.canvas,
      body: SafeArea(
        child: Column(children: [
          MPHeader(actions: [RoundIcon(icon: Icons.refresh_rounded, label: 'Refresh', onTap: _load)]),
          Expanded(
            child: b == null
                ? (_error != null ? ErrorRetry(message: _error!, onRetry: _load) : const SkeletonList(count: 3))
                : RefreshIndicator(onRefresh: _load, child: _body(b)),
          ),
          if (b != null) _composer(),
        ]),
      ),
    );
  }

  Widget _body(MarketplaceBooking b) {
    final other = b.isTrainer ? b.customerName : b.trainerName;
    return ListView(padding: const EdgeInsets.fromLTRB(18, 6, 18, 18), children: [
      Row(children: [
        if (b.isTrainer || b.trainerId.isEmpty)
          TrainerAvatar(name: other, url: '', size: 60)
        else
          FutureBuilder<List<String>>(
            key: ValueKey(b.trainerId),
            future: _coachPhotos.putIfAbsent(b.trainerId, () => loadCoachPhotos(b.trainerId)),
            builder: (_, snapshot) => ClipOval(child: SizedBox.square(
              dimension: 60,
              child: CoachPortrait(urls: snapshot.data ?? const [],
                fallback: TrainerAvatar(name: other, url: '', size: 60)),
            )),
          ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(other, style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: MP.ink)),
            Text(b.isTrainer ? 'Your client' : 'Your trainer', style: const TextStyle(color: MP.muted)),
          ]),
        ),
        StatusChip(b.status),
      ]),
      const SizedBox(height: 12),
      _Outcome(b: b),
      const SizedBox(height: 14),
      _Timeline(b: b),
      const SizedBox(height: 12),
      if (b.status == 'en_route')
        const Padding(
          padding: EdgeInsets.only(bottom: 10),
          child: BlockerNote(icon: Icons.location_off_outlined, title: 'Live location is not available', body: 'The trainer marked themselves on the way. GPS tracking and arrival estimates are not configured, so none are shown.'),
        ),
      if (b.mode == 'virtual' && b.isActive)
        const Padding(
          padding: EdgeInsets.only(bottom: 10),
          child: BlockerNote(icon: Icons.videocam_off_outlined, title: 'No in-app video room yet', body: 'Video sessions are not configured. Agree on how to meet through the messages below.'),
        ),
      Container(
        padding: const EdgeInsets.all(14),
        decoration: MP.cardBox(),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Booking details', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
          _row(Icons.confirmation_number_outlined, 'Booking ID', b.id),
          const SizedBox(height: 10),
          _row(Icons.calendar_today_outlined, fmtDate(b.startsAt), '${fmtRange(b.startsAt, b.endsAt)} (${b.durationMinutes} min)'),
          _row(Icons.place_outlined, venueCategoryLabel(b.venueCategory), [b.venueName, b.venueAddress].where((e) => e.isNotEmpty).join(', ')),
          _row(Icons.fitness_center_rounded, 'Session type', modeLabel(b.mode)),
          _row(Icons.receipt_long_outlined, 'Total ${formatCents(b.totalCents, b.currency)}', paymentStatusLabel(b.paymentStatus)),
          if (b.isTrainer) _row(Icons.person_outline_rounded, 'Fitness-context consent', b.shareFitnessContext ? 'Allowed by client; data sharing is not connected yet' : 'Not allowed'),
          if (!b.isTrainer)
            SwitchListTile.adaptive(
              contentPadding: EdgeInsets.zero,
              activeColor: MP.brand,
              value: b.shareFitnessContext,
              onChanged: _busy ? null : _consent,
              title: const Text('Allow fitness-context sharing', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
              subtitle: const Text('Permission is saved for this booking and can be revoked. Fitness-data sharing is not connected yet.', style: TextStyle(fontSize: 11.5)),
            ),
        ]),
      ),
      const SizedBox(height: 12),
      if (!b.isTrainer && b.trainerId.isNotEmpty &&
          const ['confirmed', 'en_route', 'in_progress'].contains(b.status) &&
          const ['paid', 'not_required'].contains(b.paymentStatus) &&
          b.endsAt.isAfter(DateTime.now())) ...[
        TrainerLibraryActions(trainerId: b.trainerId, trainerName: b.trainerName, service: _svc),
        const SizedBox(height: 12),
      ],
      Wrap(spacing: 8, runSpacing: 8, children: [
        if (const ['confirmed', 'en_route', 'in_progress'].contains(b.status))
          _action(Icons.event_rounded, 'Add to calendar', () => openCalendar(b)),
        if (b.venueAddress.isNotEmpty && b.mode != 'virtual') _action(Icons.directions_outlined, 'Directions', () => openDirections(b.venueAddress)),
        if (b.canViewReceipt)
          _action(Icons.receipt_outlined,
              b.paymentStatus == 'not_required' ? 'View booking record' : 'View receipt', _receipt),
        if (b.canReschedule) _action(Icons.update_rounded, 'Reschedule', _busy ? null : () => _reschedule(b)),
      ]),
      if (b.allowedTransitions.isNotEmpty) ...[
        const SizedBox(height: 14),
        Row(children: [
          for (final s in b.allowedTransitions) ...[
            Expanded(
              child: PillButton(
                label: _actionLabel(s),
                outlined: s == 'cancelled' || s == 'rejected',
                busy: _busy,
                onTap: () => _setStatus(s),
              ),
            ),
            if (s != b.allowedTransitions.last) const SizedBox(width: 8),
          ],
        ]),
      ],
      const SizedBox(height: 20),
      Row(children: const [
        Icon(Icons.forum_outlined, size: 18),
        SizedBox(width: 6),
        Text('Booking messages', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
      ]),
      const Text('Visible only to you and the other participant.', style: TextStyle(color: MP.muted, fontSize: 11.5)),
      const SizedBox(height: 8),
      if (_threadError != null)
        TextButton(onPressed: _loadThread, child: Text('Messages failed to load. Retry', style: TextStyle(color: MP.brand)))
      else if (_thread == null)
        const LinearProgressIndicator(minHeight: 2)
      else if (_thread!.messages.isEmpty)
        const Text('No messages yet.', style: TextStyle(color: MP.muted))
      else
        for (final m in _thread!.messages) _bubble(m, m.senderId == _thread!.currentUserId),
    ]);
  }

  String _actionLabel(String s) => switch (s) {
        'confirmed' => 'Accept',
        'rejected' => 'Decline',
        'en_route' => 'On my way',
        'in_progress' => 'Start session',
        'completed' => 'Complete',
        'cancelled' => 'Cancel',
        _ => s,
      };

  Widget _row(IconData i, String t, String s) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(i, size: 20, color: MP.brand),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(t, style: const TextStyle(fontWeight: FontWeight.w700)),
              if (s.isNotEmpty) Text(s, style: const TextStyle(color: MP.muted, fontSize: 12.5)),
            ]),
          ),
        ]),
      );

  Widget _action(IconData i, String l, VoidCallback? onTap) => OutlinedButton.icon(
        onPressed: onTap,
        icon: Icon(i, size: 17, color: MP.brand),
        label: Text(l, style: const TextStyle(color: MP.ink, fontWeight: FontWeight.w600)),
        style: OutlinedButton.styleFrom(side: const BorderSide(color: MP.line), shape: const StadiumBorder(), backgroundColor: MP.card),
      );

  Widget _bubble(BookingMessage m, bool mine) => Align(
        alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
        child: Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
          constraints: const BoxConstraints(maxWidth: 280),
          decoration: BoxDecoration(
            color: mine ? MP.brand : const Color(0xFFF1ECE6),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(m.text, style: TextStyle(color: mine ? Colors.white : MP.ink)),
            const SizedBox(height: 2),
            Text(fmtTime(m.createdAt), style: TextStyle(fontSize: 10, color: mine ? Colors.white70 : MP.muted)),
          ]),
        ),
      );

  Widget _composer() => Container(
        padding: const EdgeInsets.fromLTRB(14, 8, 10, 10),
        decoration: const BoxDecoration(color: MP.card, border: Border(top: BorderSide(color: MP.line))),
        child: Row(children: [
          Expanded(
            child: TextField(
              controller: _msg,
              maxLength: 2000,
              minLines: 1,
              maxLines: 4,
              decoration: InputDecoration(
                counterText: '',
                hintText: 'Message about this booking',
                isDense: true,
                filled: true,
                fillColor: MP.canvas,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(22), borderSide: const BorderSide(color: MP.line)),
              ),
            ),
          ),
          const SizedBox(width: 8),
          IconButton.filled(
            tooltip: 'Send',
            style: IconButton.styleFrom(backgroundColor: MP.brand),
            onPressed: _sending ? null : _send,
            icon: const Icon(Icons.send_rounded, color: Colors.white),
          ),
        ]),
      );
}

class _Timeline extends StatelessWidget {
  const _Timeline({required this.b});
  final MarketplaceBooking b;
  @override
  Widget build(BuildContext context) {
    if (b.status == 'cancelled' || b.status == 'rejected') {
      return BlockerNote(icon: Icons.block_rounded, title: statusLabel(b.status), body: 'Updated ${fmtDate(b.updatedAt)} ${fmtTime(b.updatedAt)}.');
    }
    final steps = ['pending', 'confirmed', if (b.mode != 'virtual') 'en_route', 'in_progress', 'completed'];
    final names = {'pending': 'Requested', 'confirmed': 'Confirmed', 'en_route': 'On the way', 'in_progress': 'Training', 'completed': 'Complete'};
    final idx = steps.indexOf(b.status);
    return Row(children: [
      for (var i = 0; i < steps.length; i++) ...[
        Column(children: [
          CircleAvatar(
            radius: 13,
            backgroundColor: i < idx ? MP.ok : i == idx ? MP.brand : const Color(0xFFD7D3CE),
            child: Icon(i < idx ? Icons.check_rounded : Icons.circle, size: i < idx ? 15 : 7, color: Colors.white),
          ),
          const SizedBox(height: 3),
          Text(names[steps[i]]!, style: TextStyle(fontSize: 10.5, fontWeight: i == idx ? FontWeight.w800 : FontWeight.w500, color: i == idx ? MP.brand : MP.muted)),
        ]),
        if (i < steps.length - 1) Expanded(child: Container(height: 2, margin: const EdgeInsets.only(bottom: 16), color: i < idx ? MP.ok : MP.line)),
      ],
    ]);
  }
}

/// Honest outcome banner: a saved request is "sent, awaiting trainer", never
/// "confirmed" or "paid" until the server says so.
class _Outcome extends StatelessWidget {
  const _Outcome({required this.b});
  final MarketplaceBooking b;
  @override
  Widget build(BuildContext context) {
    final (IconData icon, Color c, String title, String body) = switch (b.status) {
      'pending' => (Icons.hourglass_top_rounded, MP.brand, b.isTrainer ? 'New request' : 'Awaiting Trainer Confirmation',
          b.isTrainer ? 'Accept or decline this session request.' : 'Your request was sent to ${b.trainerName}.'),
      'confirmed' => (Icons.check_circle_rounded, MP.ok, 'Booking Confirmed', 'Your session is scheduled.'),
      'completed' => (Icons.task_alt_rounded, MP.ok, 'Session completed', 'This session is finished.'),
      _ => (Icons.info_outline_rounded, MP.brand, statusLabel(b.status), 'Updated ${fmtDate(b.updatedAt)} ${fmtTime(b.updatedAt)}.'),
    };
    final payment = b.paymentStatus == 'not_required'
        ? 'No payment taken. This session has no charge.'
        : 'Payment: ${paymentStatusLabel(b.paymentStatus)}';
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: c.withOpacity(.08), borderRadius: BorderRadius.circular(16), border: Border.all(color: c.withOpacity(.3))),
      child: Row(children: [
        Icon(icon, color: c, size: 34),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: MP.ink)),
            Text(body, style: const TextStyle(color: MP.muted, fontSize: 12.5)),
            const SizedBox(height: 2),
            Text(payment, style: const TextStyle(color: MP.ink, fontSize: 12, fontWeight: FontWeight.w600)),
          ]),
        ),
      ]),
    );
  }
}
