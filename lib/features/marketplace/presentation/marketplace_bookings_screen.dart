import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_booking_detail_screen.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_ui.dart';

/// Lists the caller's bookings. [trainerView] filters to appointments where
/// the caller is the trainer; otherwise customer-owned appointments.
class MarketplaceBookingsScreen extends StatefulWidget {
  const MarketplaceBookingsScreen({super.key, this.trainerView = false, this.embedded = false, this.service});
  final bool trainerView, embedded;
  final MarketplaceService? service;
  @override
  State<MarketplaceBookingsScreen> createState() => _S();
}

class _S extends State<MarketplaceBookingsScreen> {
  late final MarketplaceService _svc = widget.service ?? MarketplaceService.instance;
  List<MarketplaceBooking>? _items;
  String? _error;
  bool _upcoming = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final r = await _svc.bookings();
      if (mounted) setState(() => _items = r.bookings.where((b) => b.isTrainer == widget.trainerView).toList());
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final all = _items;
    final list = all == null
        ? null
        : (all.where((b) => _upcoming ? b.isActive : !b.isActive).toList()
          ..sort((a, b) => _upcoming ? a.startsAt.compareTo(b.startsAt) : b.startsAt.compareTo(a.startsAt)));
    final content = Column(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(18, 4, 18, 10),
        child: Row(children: [
          for (final u in const [true, false])
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: ChoiceChip(
                label: Text(u ? 'Upcoming' : 'Past'),
                selected: _upcoming == u,
                selectedColor: MP.brandSoft,
                onSelected: (_) => setState(() => _upcoming = u),
              ),
            ),
        ]),
      ),
      Expanded(
        child: _error != null
            ? ErrorRetry(message: _error!, onRetry: _load)
            : list == null
                ? const SkeletonList()
                : RefreshIndicator(
                    onRefresh: _load,
                    child: list.isEmpty
                        ? ListView(children: [
                            const SizedBox(height: 60),
                            Icon(Icons.event_busy_rounded, size: 44, color: MP.brand),
                            const SizedBox(height: 10),
                            Text(
                              widget.trainerView ? 'No ${_upcoming ? 'upcoming' : 'past'} client bookings.' : 'No ${_upcoming ? 'upcoming' : 'past'} sessions.',
                              textAlign: TextAlign.center,
                              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                            ),
                            if (!widget.trainerView)
                              Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 60, vertical: 14),
                                child: PillButton(label: 'Find a trainer', onTap: () => Get.toNamed(AppRoute.marketplaceScreen)),
                              ),
                          ])
                        : ListView.separated(
                            padding: const EdgeInsets.fromLTRB(18, 0, 18, 24),
                            itemCount: list.length,
                            separatorBuilder: (_, __) => const SizedBox(height: 10),
                            itemBuilder: (_, i) => _tile(list[i]),
                          ),
                  ),
      ),
    ]);
    if (widget.embedded) return content;
    return PearlScaffold(
      backgroundColor: MP.canvas,
      body: SafeArea(
        child: Column(children: [
          const MPHeader(),
          const Padding(
            padding: EdgeInsets.fromLTRB(18, 6, 18, 6),
            child: Align(alignment: Alignment.centerLeft, child: Text('My sessions', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800))),
          ),
          Expanded(child: content),
        ]),
      ),
    );
  }

  Widget _tile(MarketplaceBooking b) => InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () async {
          await Get.to(() => MarketplaceBookingDetailScreen(bookingId: b.id, initial: b));
          _load();
        },
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: MP.cardBox(),
          child: Row(children: [
            Container(
              width: 54,
              padding: const EdgeInsets.symmetric(vertical: 8),
              decoration: BoxDecoration(color: MP.brandSoft, borderRadius: BorderRadius.circular(12)),
              child: Column(children: [
                Text(fmtDate(b.startsAt).split(', ')[1].split(' ')[0].toUpperCase(), style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: MP.brand)),
                Text('${b.startsAt.toLocal().day}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
              ]),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(widget.trainerView ? b.customerName : b.trainerName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5)),
                Text('${fmtRange(b.startsAt, b.endsAt)}  |  ${modeLabel(b.mode)}', style: const TextStyle(color: MP.muted, fontSize: 12.5)),
                if (b.venueName.isNotEmpty) Text(b.venueName, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5)),
              ]),
            ),
            StatusChip(b.status),
          ]),
        ),
      );
}
