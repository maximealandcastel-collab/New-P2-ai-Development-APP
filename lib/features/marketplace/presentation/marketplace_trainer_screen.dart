import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_review_screen.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_ui.dart';

/// Trainer details + session selection (mode, venue, UTC slot shown in local
/// time). No ratings, reviews or session counts are shown because the API
/// does not provide verified ones.
class MarketplaceTrainerScreen extends StatefulWidget {
  const MarketplaceTrainerScreen({super.key, required this.trainerId, this.preview, this.capabilities = const MarketplaceCapabilities(), this.service});
  final String trainerId;
  final MarketplaceTrainer? preview;
  final MarketplaceCapabilities capabilities;
  final MarketplaceService? service;
  @override
  State<MarketplaceTrainerScreen> createState() => _MarketplaceTrainerScreenState();
}

class _MarketplaceTrainerScreenState extends State<MarketplaceTrainerScreen> {
  late final MarketplaceService _svc = widget.service ?? MarketplaceService.instance;
  MarketplaceTrainer? _t;
  String? _error;
  bool _loading = true;
  String? _mode;
  String _venue = 'partner_gym';
  MarketplaceSlot? _slot;
  final _address = TextEditingController();
  bool _share = false;
  bool _aboutTab = false;

  @override
  void initState() {
    super.initState();
    _t = widget.preview;
    _load();
  }

  @override
  void dispose() {
    _address.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final t = await _svc.trainer(widget.trainerId);
      if (!mounted) return;
      setState(() {
        _t = t;
        final modes = t.offering?.modes ?? const [];
        _mode ??= modes.isEmpty ? null : modes.first;
        _syncVenue();
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _syncVenue() {
    _venue = switch (_mode) {
      'home' => 'client_location',
      'virtual' => 'virtual',
      _ => _venue == 'my_facility' ? 'my_facility' : 'partner_gym',
    };
  }

  OfferedService? get _service => firstOrNull(_t?.offering?.services, (s) => s.mode == _mode);

  List<MarketplaceSlot> get _slots {
    final now = DateTime.now().toUtc();
    final list = (_t?.offering?.slots ?? const <MarketplaceSlot>[])
        .where((s) => s.available && s.id != null && s.mode == _mode && s.startsAt.isAfter(now))
        .toList()
      ..sort((a, b) => a.startsAt.compareTo(b.startsAt));
    return list;
  }

  void _continue() {
    final t = _t!;
    if (!passesBookingGate()) {
      openBookingPaywall(t.id);
      return;
    }
    Get.to(() => MarketplaceReviewScreen(
          trainer: t,
          capabilities: widget.capabilities,
          service: _svc,
          request: BookingRequest(
            trainerId: t.id,
            slotId: _slot!.id!,
            venueCategory: _venue,
            address: _venue == 'client_location' ? _address.text : null,
            shareFitnessContext: _share,
          ),
        ));
  }

  @override
  Widget build(BuildContext context) {
    final t = _t;
    return PearlScaffold(
      backgroundColor: MP.canvas,
      body: SafeArea(
        child: Column(children: [
          const MPHeader(),
          Expanded(
            child: t == null
                ? (_error != null ? ErrorRetry(message: _error!, onRetry: _load) : const SkeletonList(count: 3))
                : RefreshIndicator(onRefresh: _load, child: _body(t)),
          ),
          if (t != null) _footer(t),
        ]),
      ),
    );
  }

  Widget _body(MarketplaceTrainer t) {
    final o = t.offering;
    final s = _service;
    final slots = _slots;
    final videoBlocked = _mode == 'virtual' && (!widget.capabilities.videoSessions || o?.videoReady != true);
    final byDay = <String, List<MarketplaceSlot>>{};
    for (final sl in slots) {
      byDay.putIfAbsent(fmtDate(sl.startsAt), () => []).add(sl);
    }
    return ListView(padding: const EdgeInsets.fromLTRB(18, 8, 18, 24), children: [
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        TrainerAvatar(name: t.name, url: t.profileImage, size: 116, radius: 20),
        const SizedBox(width: 14),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Flexible(child: Text(t.name, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: MP.ink, letterSpacing: -.5))),
              if (t.isVerified) ...[const SizedBox(width: 6), Icon(Icons.verified_rounded, color: MP.brand, size: 20)],
            ]),
            if (t.specialty.isNotEmpty) Text(t.specialty, style: const TextStyle(color: MP.muted, fontSize: 14)),
            const SizedBox(height: 8),
            Wrap(spacing: 6, runSpacing: 6, children: [
              for (final c in t.certifications.take(4))
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(color: const Color(0xFFF1ECE6), borderRadius: BorderRadius.circular(20)),
                  child: Text(c, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: MP.ink)),
                ),
            ]),
            if (t.certifications.isNotEmpty)
              const Padding(
                padding: EdgeInsets.only(top: 4),
                child: Text('Certifications are listed as provided by the trainer.', style: TextStyle(fontSize: 10.5, color: MP.muted)),
              ),
          ]),
        ),
      ]),
      const SizedBox(height: 14),
      if (o != null && (o.venueName.isNotEmpty || t.distanceKm != null))
        Container(
          padding: const EdgeInsets.all(12),
          decoration: MP.cardBox(),
          child: Row(children: [
            Icon(Icons.place_outlined, color: MP.brand),
            const SizedBox(width: 8),
            Expanded(
              child: Text([o.venueName, o.venueAddress].where((e) => e.isNotEmpty).join('\n'),
                  style: const TextStyle(color: MP.ink, fontSize: 13)),
            ),
            if (t.distanceKm != null) Text('${t.distanceKm!.toStringAsFixed(1)} km', style: const TextStyle(fontWeight: FontWeight.w700)),
          ]),
        ),
      const SizedBox(height: 12),
      Row(children: [
        _Tab(label: 'Book session', active: !_aboutTab, onTap: () => setState(() => _aboutTab = false)),
        _Tab(label: 'About', active: _aboutTab, onTap: () => setState(() => _aboutTab = true)),
        const Spacer(),
        TextButton(
          onPressed: () => Get.toNamed(AppRoute.trainerProfileScreen, arguments: t.id),
          child: Text('Full profile', style: TextStyle(color: MP.brand, fontWeight: FontWeight.w700)),
        ),
      ]),
      const Divider(height: 1),
      const SizedBox(height: 14),
      if (_aboutTab) ...[
        Text(t.bio.isEmpty ? 'This trainer has not added a bio yet.' : t.bio, style: const TextStyle(height: 1.5, color: MP.ink)),
        const SizedBox(height: 12),
        const BlockerNote(
          icon: Icons.reviews_outlined,
          title: 'Ratings and reviews are not available',
          body: 'We only show verified reviews. Reviews will appear here once session-verified reviewing is launched.',
        ),
      ] else if (o == null || o.services.isEmpty) ...[
        const BlockerNote(
          title: 'Not taking marketplace bookings yet',
          body: 'This trainer has not published bookable services. You can still view their full profile and existing subscription options.',
        ),
      ] else ...[
        const Text('Training service', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17, color: MP.ink)),
        const SizedBox(height: 10),
        Row(children: [
          for (final m in const ['gym', 'home', 'virtual']) ...[
            Expanded(
              child: ChoiceTile(
                icon: switch (m) { 'gym' => Icons.fitness_center_rounded, 'home' => Icons.home_outlined, _ => Icons.videocam_outlined },
                title: modeLabel(m),
                subtitle: o.modes.contains(m) ? switch (m) { 'gym' => 'At a gym venue', 'home' => 'Trainer travels to you', _ => 'Remote session' } : 'Not offered',
                selected: _mode == m,
                onTap: o.modes.contains(m)
                    ? () => setState(() {
                          _mode = m;
                          _slot = null;
                          _syncVenue();
                        })
                    : null,
              ),
            ),
            if (m != 'virtual') const SizedBox(width: 8),
          ],
        ]),
        if (_mode == 'gym') ...[
          const SizedBox(height: 14),
          const Text('Meeting location', style: TextStyle(fontWeight: FontWeight.w700, color: MP.ink)),
          const SizedBox(height: 8),
          Wrap(spacing: 8, children: [
            for (final v in const ['partner_gym', 'my_facility'])
              ChoiceChip(
                label: Text(venueCategoryLabel(v)),
                selected: _venue == v,
                selectedColor: MP.brandSoft,
                onSelected: (_) => setState(() => _venue = v),
              ),
          ]),
        ],
        if (_mode == 'home') ...[
          const SizedBox(height: 14),

            const BlockerNote(title: 'Home visits not yet bookable', body: 'Home sessions require safety clearance, address and travel verification that are not configured yet. The quote will show the exact blocker.'),
          const SizedBox(height: 8),
          TextField(
            controller: _address,
            decoration: InputDecoration(
              labelText: 'Session address',
              helperText: 'Shared only with this trainer for this booking. Never published on the map.',
              filled: true,
              fillColor: MP.card,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onChanged: (_) => setState(() {}),
          ),
        ],
        if (_mode == 'virtual' && videoBlocked) ...[
          const SizedBox(height: 14),
          const BlockerNote(icon: Icons.videocam_off_outlined, title: 'In-app video is not configured', body: 'Virtual sessions can be requested, but there is no in-app meeting room yet. Your trainer will coordinate through booking messages.'),
        ],
        const SizedBox(height: 16),
        const Text('Select a time', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17, color: MP.ink)),
        const SizedBox(height: 4),
        Text('Shown in your local time zone. Trainer zone: ${o.timezone}.', style: const TextStyle(fontSize: 11.5, color: MP.muted)),
        const SizedBox(height: 10),
        if (byDay.isEmpty)
          const Text('No open times for this mode right now. Check back later.', style: TextStyle(color: MP.muted))
        else
          for (final e in byDay.entries) ...[
            Text(e.key, style: const TextStyle(fontWeight: FontWeight.w700, color: MP.ink)),
            const SizedBox(height: 6),
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (final sl in e.value)
                ChoiceChip(
                  label: Text(fmtTime(sl.startsAt)),
                  selected: _slot?.id == sl.id,
                  selectedColor: MP.brand,
                  labelStyle: TextStyle(color: _slot?.id == sl.id ? Colors.white : MP.ink, fontWeight: FontWeight.w600),
                  onSelected: (_) => setState(() => _slot = sl),
                ),
            ]),
            const SizedBox(height: 12),
          ],
        SwitchListTile.adaptive(
          contentPadding: EdgeInsets.zero,
          activeColor: MP.brand,
          value: _share,
          onChanged: (v) => setState(() => _share = v),
          title: const Text('Share my fitness profile with this trainer', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
          subtitle: const Text('Optional. Only for this booking.', style: TextStyle(fontSize: 11.5)),
        ),
        if (s != null)
          Container(
            margin: const EdgeInsets.only(top: 6),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: const Color(0xFFF1ECE6), borderRadius: BorderRadius.circular(14)),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('Session price', style: TextStyle(fontWeight: FontWeight.w700, color: MP.ink)),
                  Text('${s.durationMinutes} min - ${modeLabel(s.mode)}', style: const TextStyle(fontSize: 12, color: MP.muted)),
                ]),
              ),
              Text(formatCents(s.priceCents, s.currency), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: MP.ink)),
            ]),
          ),
      ],
      if (_loading) const Padding(padding: EdgeInsets.only(top: 12), child: LinearProgressIndicator(minHeight: 2)),
    ]);
  }

  Widget _footer(MarketplaceTrainer t) {
    final ready = _slot != null && (_venue != 'client_location' || _address.text.trim().length >= 6);
    return Container(
      padding: const EdgeInsets.fromLTRB(18, 10, 18, 12),
      decoration: const BoxDecoration(color: MP.card, border: Border(top: BorderSide(color: MP.line))),
      child: Row(children: [
        Expanded(
          flex: 2,
          child: PillButton(
            label: 'Contact',
            icon: Icons.chat_bubble_outline_rounded,
            outlined: true,
            onTap: () => Get.snackbar('Messaging opens with a booking',
                'Booking conversations are private to you and ${t.name}. Request a session to start one, or use Full profile for existing contact options.',
                snackPosition: SnackPosition.BOTTOM, margin: const EdgeInsets.all(12), backgroundColor: MP.card),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          flex: 3,
          child: PillButton(label: 'Review booking', icon: Icons.event_available_rounded, onTap: ready ? _continue : null),
        ),
      ]),
    );
  }
}

class _Tab extends StatelessWidget {
  const _Tab({required this.label, required this.active, required this.onTap});
  final String label;
  final bool active;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.fromLTRB(4, 10, 14, 8),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: active ? MP.brand : Colors.transparent, width: 3))),
          child: Text(label, style: TextStyle(fontWeight: FontWeight.w700, color: active ? MP.brand : MP.muted)),
        ),
      );
}
