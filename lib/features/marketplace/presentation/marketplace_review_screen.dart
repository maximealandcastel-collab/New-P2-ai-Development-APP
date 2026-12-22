import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_booking_detail_screen.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_ui.dart';

/// Server quote review. Paid checkout is shown as blocked until the server
/// reports `paidCheckout: true`; only zero-total quotes may be requested.
class MarketplaceReviewScreen extends StatefulWidget {
  const MarketplaceReviewScreen({super.key, required this.trainer, required this.request, required this.capabilities, this.service});
  final MarketplaceTrainer trainer;
  final BookingRequest request;
  final MarketplaceCapabilities capabilities;
  final MarketplaceService? service;
  @override
  State<MarketplaceReviewScreen> createState() => _MarketplaceReviewScreenState();
}

class _MarketplaceReviewScreenState extends State<MarketplaceReviewScreen> {
  late final MarketplaceService _svc = widget.service ?? MarketplaceService.instance;
  final String _idem = MarketplaceService.newIdempotencyKey();
  BookingQuote? _q;
  String? _error;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _quote();
  }

  Future<void> _quote() async {
    setState(() => _error = null);
    try {
      final q = await _svc.quote(widget.request);
      if (mounted) setState(() => _q = q);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
  }

  Future<void> _book() async {
    if (_submitting) return;
    setState(() => _submitting = true);
    try {
      final b = await _svc.book(widget.request, _idem);
      if (!mounted) return;
      Get.off(() => MarketplaceBookingDetailScreen(
            bookingId: b.id,
            initial: b,
            service: _svc,
          ));
    } on MarketplaceException catch (e) {
      showMpError(e.isConflict ? 'That time was just taken. Go back and pick another slot.' : e.message);
    } catch (e) {
      showMpError(e);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final q = _q;
    return PearlScaffold(
      backgroundColor: MP.canvas,
      body: SafeArea(
        child: Column(children: [
          const MPHeader(),
          const Text('Booking review', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: MP.ink)),
          const SizedBox(height: 10),
          const _Steps(current: 2),
          Expanded(
            child: _error != null
                ? ErrorRetry(message: _error!, onRetry: _quote)
                : q == null
                    ? const SkeletonList(count: 4)
                    : ListView(padding: const EdgeInsets.all(18), children: [
                        _card(Row(children: [
                          TrainerAvatar(name: widget.trainer.name, url: widget.trainer.profileImage, size: 64),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(q.trainerName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
                              if (widget.trainer.specialty.isNotEmpty)
                                Text(widget.trainer.specialty, style: const TextStyle(color: MP.muted)),
                            ]),
                          ),
                        ])),
                        _card(_line(Icons.place_outlined, venueCategoryLabel(q.venueCategory),
                            [q.venueName, q.venueAddress].where((e) => e.isNotEmpty).join('\n').ifEmpty('Shared after the trainer accepts'))),
                        _card(Row(children: [
                          Expanded(child: _line(Icons.calendar_today_outlined, 'Date', fmtDate(q.startsAt))),
                          Expanded(child: _line(Icons.schedule_rounded, 'Time', fmtRange(q.startsAt, q.endsAt))),
                        ])),
                        _card(_line(Icons.fitness_center_rounded, 'Session', '${modeLabel(q.mode)} - ${q.durationMinutes} minutes')),
                        _card(Column(children: [
                          _price('Training session (${q.durationMinutes} min)', formatCents(q.priceCents, q.currency)),
                          _price('Service fee', formatCents(q.feeCents, q.currency)),
                          const Divider(),
                          _price('Total', formatCents(q.totalCents, q.currency), bold: true),
                        ])),
                        if (q.totalCents > 0 && !widget.capabilities.paidCheckout)
                          const Padding(
                            padding: EdgeInsets.only(bottom: 10),
                            child: BlockerNote(
                              icon: Icons.credit_card_off_outlined,
                              title: 'Payment method unavailable',
                              body: 'Secure in-app checkout has not been configured for this gym yet, so paid sessions cannot be booked or charged here. Nothing has been charged.',
                            ),
                          ),
                        for (final b in q.blockers)
                          Padding(padding: const EdgeInsets.only(bottom: 8), child: BlockerNote(title: 'Cannot book yet', body: b)),
                        if (q.totalCents == 0 && q.requestableWith(widget.capabilities))
                          const Text('This is a no-charge session. Sending creates a pending request the trainer must accept.',
                              style: TextStyle(color: MP.muted, fontSize: 12.5)),
                      ]),
          ),
          if (q != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 6, 18, 14),
              child: SizedBox(
                width: double.infinity,
                child: q.requestableWith(widget.capabilities) && q.totalCents == 0
                    ? PillButton(label: 'Send booking request', icon: Icons.send_rounded, busy: _submitting, onTap: _book)
                    : PillButton(
                        label: q.totalCents > 0 ? 'Paid checkout unavailable' : 'Booking unavailable',
                        icon: Icons.lock_outline_rounded,
                        onTap: null,
                      ),
              ),
            ),
        ]),
      ),
    );
  }

  Widget _card(Widget child) => Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(14),
        decoration: MP.cardBox(),
        child: child,
      );

  Widget _line(IconData i, String title, String body) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(i, color: MP.brand, size: 22),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w800, color: MP.ink)),
            Text(body, style: const TextStyle(color: MP.muted, fontSize: 13)),
          ]),
        ),
      ]);

  Widget _price(String l, String v, {bool bold = false}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(children: [
          Expanded(child: Text(l, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w400, fontSize: bold ? 17 : 14))),
          Text(v, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w500, fontSize: bold ? 20 : 14)),
        ]),
      );
}

extension on String {
  String ifEmpty(String f) => isEmpty ? f : this;
}

class _Steps extends StatelessWidget {
  const _Steps({required this.current});
  final int current;
  @override
  Widget build(BuildContext context) {
    const labels = ['Trainer', 'Session', 'Review', 'Requested'];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 18),
      child: Row(children: [
        for (var i = 0; i < labels.length; i++) ...[
          Column(children: [
            CircleAvatar(
              radius: 13,
              backgroundColor: i <= current ? MP.brand : const Color(0xFFBDBAB6),
              child: i < current
                  ? const Icon(Icons.check_rounded, size: 15, color: Colors.white)
                  : Text('${i + 1}', style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700)),
            ),
            const SizedBox(height: 3),
            Text(labels[i], style: TextStyle(fontSize: 11, color: i == current ? MP.brand : MP.muted, fontWeight: FontWeight.w600)),
          ]),
          if (i < labels.length - 1)
            Expanded(child: Container(height: 2, margin: const EdgeInsets.only(bottom: 16), color: i < current ? MP.brand : MP.line)),
        ],
      ]),
    );
  }
}
