import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_booking_detail_screen.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_trainer_screen.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_ui.dart';

/// Discovery: map (Leaflet with Mapbox tiles when configured) and list of real catalog trainers.
class MarketplaceDiscoveryScreen extends StatefulWidget {
  const MarketplaceDiscoveryScreen({super.key, this.service});
  final MarketplaceService? service;
  @override
  State<MarketplaceDiscoveryScreen> createState() => _MarketplaceDiscoveryScreenState();
}

class _MarketplaceDiscoveryScreenState extends State<MarketplaceDiscoveryScreen> {
  late final MarketplaceService _svc = widget.service ?? MarketplaceService.instance;
  final _q = TextEditingController();
  final _trainerCards = ScrollController();
  double _cardExtent = 180;
  bool _draggingCards = false;
  Timer? _debounce;
  final List<MarketplaceTrainer> _items = [];
  MarketplaceCapabilities _caps = const MarketplaceCapabilities();
  String? _mode;
  bool _map = true, _loading = true, _loadingMore = false, _hasMore = false;
  int _page = 1, _generation = 0, _viewRequest = 0;
  int? _pinCount;
  String? _mapFailure;
  String _filter = '';
  int _selectedTrainerPage = 0;
  String? _error;
  double? _lat, _lng;
  String? _areaLabel;
  double _radiusKm = 25;
  bool _locating = false;
  MarketplaceBooking? _activeBooking;

  @override
  void initState() {
    super.initState();
    _load();
    _loadActiveBooking();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _q.dispose();
    _trainerCards.dispose();
    super.dispose();
  }

  Future<void> _load({bool more = false}) async {
    if (!mounted) return;
    if (more) {
      if (_loading || _loadingMore || !_hasMore) return;
      setState(() => _loadingMore = true);
    } else {
      _generation++;
      _viewRequest++;
      _filter = _q.text.trim();
      _mapFailure = null;
      _pinCount = null;
      if (_trainerCards.hasClients) _trainerCards.jumpTo(0);
      setState(() {
        _loading = true;
        _selectedTrainerPage = 0;
        _error = null;
      });
    }
    final generation = _generation;
    try {
      final page = await _svc.catalog(
        page: more ? _page + 1 : 1,
        q: _filter,
        mode: _mode,
        lat: _lat,
        lng: _lng,
        radiusKm: _lat == null ? null : _radiusKm,
      );
      if (!mounted || generation != _generation) return;
      setState(() {
        if (!more) _items.clear();
        final seen = _items.map((t) => t.id).toSet();
        _items.addAll(page.trainers.where((t) => seen.add(t.id)));
        _page = page.page == 0 ? (more ? _page + 1 : 1) : page.page;
        _hasMore = page.hasMore;
        _caps = page.capabilities;
      });
    } catch (e) {
      if (!mounted || generation != _generation) return;
      if (more) {
        showMpError(e);
      } else {
        setState(() => _error = e.toString());
      }
    } finally {
      if (mounted && generation == _generation) setState(() => _loading = _loadingMore = false);
    }
  }

  Future<List<Map<String,dynamic>>?> _viewport(List<double> bounds) async {
    if (!mounted || !_map) return null;
    final request = ++_viewRequest;
    try {
      final pins = await _svc.mapPins(bounds, _filter, _mode);
      if (!mounted || request != _viewRequest) return null;
      setState(() {
        _pinCount = pins.length;
        _mapFailure = null;
      });
      return pins;
    } catch (error) {
      if (mounted && request == _viewRequest) {
        setState(() {
          if (error is MarketplaceException && error.missingMapRoute) {
            _map = false;
            _viewRequest++;
            _mapFailure = 'Map unavailable. Showing the trainer list instead.';
          } else {
            _mapFailure = error is MarketplaceException
                ? error.mapHint
                : 'Map refresh unavailable. Switch to List to browse trainers.';
          }
        });
      }
      return null;
    }
  }

  Future<void> _searchArea() async {
    final address = _q.text.trim();
    if (address.isEmpty) return;
    _debounce?.cancel();
    setState(() => _locating = true);
    try {
      final point = await _svc.locate(address);
      if (!mounted || address != _q.text.trim()) return;
      _lat = point.lat;
      _lng = point.lng;
      _areaLabel = point.label;
      _q.clear();
      await _load();
    } catch (e) {
      if (mounted) showMpError(e);
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _locate() async {
    if (_lat != null) {
      setState(() {
        _lat = _lng = null;
        _areaLabel = null;
      });
      return _load();
    }
    setState(() => _locating = true);
    try {
      if (!await Geolocator.isLocationServiceEnabled()) throw 'Location services are off.';
      var p = await Geolocator.checkPermission();
      if (p == LocationPermission.denied) p = await Geolocator.requestPermission();
      if (p == LocationPermission.denied || p == LocationPermission.deniedForever) {
        throw 'Location permission was not granted. Showing all trainers instead.';
      }
      final pos = await Geolocator.getCurrentPosition().timeout(const Duration(seconds: 10));
      if (!mounted) return;
      _lat = pos.latitude;
      _lng = pos.longitude;
      _areaLabel = 'Current location';
      await _load();
    } catch (e) {
      showMpError(e);
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _loadActiveBooking() async {
    try {
      final result = await _svc.bookings();
      final active = result.bookings
          .where((booking) => !booking.isTrainer && booking.isActive)
          .toList()
        ..sort((a, b) => a.startsAt.compareTo(b.startsAt));
      if (mounted) {
        setState(() => _activeBooking = active.isEmpty ? null : active.first);
      }
    } catch (_) {
      // Discovery remains available when booking history is unavailable.
      if (mounted) setState(() => _activeBooking = null);
    }
  }

  Future<void> _selectPin(String id) async {
    if (!mounted) return;
    final index = _items.indexWhere((trainer) => trainer.id == id);
    if (index < 0 || !_trainerCards.hasClients) {
      await _open(id);
      return;
    }

    _draggingCards = false;
    setState(() => _selectedTrainerPage = index);
    _trainerCards.animateTo(
      (index * _cardExtent).clamp(0.0, _trainerCards.position.maxScrollExtent).toDouble(),
      duration: const Duration(milliseconds: 240),
      curve: Curves.easeOut,
    );
  }

  Future<void> _open(String id) async {
    final trainer = firstOrNull(_items, (item) => item.id == id);
    await Get.to(() => MarketplaceTrainerScreen(
          trainerId: id,
          preview: trainer,
          capabilities: _caps,
          service: _svc,
        ));
    if (mounted) await _loadActiveBooking();
  }

  Future<void> _openActiveBooking(MarketplaceBooking booking) async {
    await Get.to(() => MarketplaceBookingDetailScreen(
          bookingId: booking.id,
          initial: booking,
          service: _svc,
        ));
    if (mounted) await _loadActiveBooking();
  }

  @override
  Widget build(BuildContext context) {
    final mapped = _pinCount ?? _items.where((t) => t.offering?.publicPin == true).length;
    return PearlScaffold(
      backgroundColor: MP.canvas,
      body: SafeArea(
        child: NotificationListener<ScrollNotification>(
          onNotification: (n) {
            if (n.metrics.pixels > n.metrics.maxScrollExtent - 300) _load(more: true);
            return false;
          },
          child: CustomScrollView(slivers: [
            SliverToBoxAdapter(
              child: MPHeader(actions: [
                RoundIcon(
                  icon: Icons.event_note_rounded,
                  label: 'My bookings',
                  onTap: () => Get.toNamed(AppRoute.marketplaceBookingsScreen),
                ),
              ]),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(18, 8, 18, 0),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text(
                    'Find your trainer',
                    style: TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.w800,
                      color: MP.ink,
                      letterSpacing: -.6,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Discover coaches that match your goals.',
                    style: TextStyle(color: MP.muted, fontSize: 14),
                  ),
                  if (_activeBooking case final booking?) ...[
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      onPressed: () => _openActiveBooking(booking),
                      icon: const Icon(Icons.event_available_outlined),
                      label: const Text('View Active Booking'),
                      style: OutlinedButton.styleFrom(foregroundColor: MP.brand),
                    ),
                  ],
                  const SizedBox(height: 14),
                  Row(children: [
                    Expanded(
                      child: Container(
                        height: 46,
                        decoration: MP.cardBox(),
                        child: Row(children: [
                          const SizedBox(width: 12),
                          const Icon(Icons.search_rounded, color: MP.muted, size: 20),
                          const SizedBox(width: 6),
                          Expanded(
                            child: TextField(
                              controller: _q,
                              textInputAction: TextInputAction.search,
                              onSubmitted: (_) => _load(),
                              onChanged: (_) {
                                setState(() {});
                                _debounce?.cancel();
                                _debounce = Timer(const Duration(milliseconds: 450), _load);
                              },
                              decoration: const InputDecoration(
                                  border: InputBorder.none, isDense: true, hintText: 'Trainer, specialty, venue or city'),
                            ),
                          ),
                          IconButton(
                            tooltip: _lat == null ? 'Sort by distance from me' : 'Clear search center',
                            onPressed: _locating ? null : _locate,
                            icon: _locating
                                ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                                : Icon(_lat == null ? Icons.near_me_outlined : Icons.near_me_rounded,
                                    color: _lat == null ? MP.ink : MP.brand, size: 20),
                          ),
                        ]),
                      ),
                    ),
                    const SizedBox(width: 8),
                    _Segmented(map: _map, onChanged: (v) => setState(() {
                      _viewRequest++;
                      _mapFailure = null;
                      _map = v;
                    })),
                  ]),
                  if (_q.text.trim().isNotEmpty)
                    TextButton.icon(
                      onPressed: _locating ? null : _searchArea,
                      icon: const Icon(Icons.location_on_outlined),
                      label: const Text('Use as city, ZIP or address'),
                    ),
                  const SizedBox(height: 12),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(children: [
                      for (final m in const [null, 'gym', 'home', 'virtual'])
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: _ModeChip(
                            label: m == null ? 'All modes' : modeLabel(m),
                            icon: switch (m) {
                              'gym' => Icons.fitness_center_rounded,
                              'home' => Icons.home_outlined,
                              'virtual' => Icons.videocam_outlined,
                              _ => Icons.tune_rounded,
                            },
                            active: _mode == m,
                            onTap: () {
                              setState(() => _mode = m);
                              _load();
                            },
                          ),
                        ),
                    ]),
                  ),
                  if (_lat != null) ...[
                    const SizedBox(height: 6),
                    if (_areaLabel != null)
                      Align(
                        alignment: Alignment.centerLeft,
                        child: Text(_areaLabel!, maxLines: 2, overflow: TextOverflow.ellipsis),
                      ),
                    Row(children: [
                      Text('Within ${_radiusKm.round()} km', style: const TextStyle(fontWeight: FontWeight.w700, color: MP.ink)),
                      Expanded(
                        child: Slider(
                          value: _radiusKm,
                          min: 2,
                          max: 80,
                          activeColor: MP.brand,
                          onChanged: (v) => setState(() => _radiusKm = v),
                          onChangeEnd: (_) => _load(),
                        ),
                      ),
                    ]),
                  ],
                ]),
              ),
            ),
            if (!_map && _mapFailure != null)
              SliverToBoxAdapter(child: Padding(
                padding: const EdgeInsets.fromLTRB(18, 12, 18, 0),
                child: Text(_mapFailure!),
              )),
            if (_map)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(18, 12, 18, 0),
                  child: Column(children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(18),
                      child: SizedBox(
                        height: 300,
                        child: _loading
                            ? Container(color: const Color(0xFFF1ECE6))
                            : VenueMap(
                                key: ValueKey(_generation),
                                trainers: _mode == null || _mode == 'gym' ? _items : const [],
                                userLat: _lat, userLng: _lng, onPin: _selectPin, loadPins: _viewport,
                              ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      _loading
                          ? 'Loading venues'
                          : _mapFailure != null
                              ? _mapFailure!
                              : mapped == 0
                                  ? 'No published venues in view. Browse the list for home visits and virtual sessions.'
                                  : '$mapped ${mapped == 1 ? "trainer" : "trainers"} in view. Tap a pin to explore.',
                      style: const TextStyle(fontSize: 11.5, color: MP.muted),
                    ),
                  ]),
                ),
              ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(18, 16, 18, 8),
                child: Row(children: [
                  Expanded(
                    child: Text('Trainers Near Me',
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: MP.ink)),
                  ),
                  TextButton(
                    onPressed: _map
                        ? () => setState(() {
                            _viewRequest++;
                            _mapFailure = null;
                            _map = false;
                          })
                        : () => Get.toNamed(AppRoute.findTrainerScreen),
                    child: Text(
                      _map ? 'Browse trainer list' : 'Full coach catalog',
                      style: TextStyle(color: MP.brand, fontWeight: FontWeight.w700),
                    ),
                  ),
                ]),
              ),
            ),
            if (!_caps.paidCheckout)
              const SliverToBoxAdapter(
                child: Padding(
                  padding: EdgeInsets.fromLTRB(18, 0, 18, 10),
                  child: BlockerNote(
                    title: 'Paid checkout is not live yet',
                    body: 'You can browse every trainer and review exact prices. Paid sessions cannot be booked in the app until secure checkout is configured. Free sessions can be requested now.',
                  ),
                ),
              ),
            if (_loading)
              const SliverToBoxAdapter(child: SkeletonList())
            else if (_error != null)
              SliverToBoxAdapter(child: ErrorRetry(message: _error!, onRetry: _load))
            else if (_items.isEmpty)
              SliverToBoxAdapter(child: _Empty(onCatalog: () => Get.toNamed(AppRoute.findTrainerScreen)))
            else if (_map)
              SliverToBoxAdapter(
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final scale =
                        MediaQuery.textScalerOf(context).scale(14) / 14;
                    final width = constraints.maxWidth;
                    final minExtent = 168 * scale.clamp(1.0, 2.5);
                    _cardExtent = (width * .45)
                        .clamp(minExtent, minExtent + 60)
                        .toDouble();
                    return SizedBox(
                      height:
                          142.0 + 136.0 * scale.clamp(1.0, double.infinity),
                      child: NotificationListener<ScrollNotification>(
                        onNotification: (event) {
                          if (event is ScrollStartNotification) {
                            _draggingCards = event.dragDetails != null;
                          }
                          if (event is ScrollEndNotification &&
                              _draggingCards &&
                              _items.isNotEmpty) {
                            _draggingCards = false;
                            final page = (event.metrics.pixels / _cardExtent)
                                .round();
                            setState(
                              () => _selectedTrainerPage = page
                                  .clamp(0, _items.length - 1)
                                  .toInt(),
                            );
                          }
                          return false;
                        },
                        child: Stack(
                          children: [
                            Positioned.fill(
                              child: ListView.builder(
                                controller: _trainerCards,
                                scrollDirection: Axis.horizontal,
                                padding: const EdgeInsetsDirectional.only(
                                  start: 14,
                                  end: 6,
                                ),
                                itemExtent: _cardExtent,
                                itemCount: _items.length,
                                itemBuilder: (_, index) {
                                  final trainer = _items[index];
                                  return Padding(
                                    padding: const EdgeInsetsDirectional.only(
                                      end: 9,
                                      top: 4,
                                      bottom: 6,
                                    ),
                                    child: MapTrainerCard(
                                      trainer: trainer,
                                      selected: index == _selectedTrainerPage,
                                      onTap: () => _open(trainer.id),
                                    ),
                                  );
                                },
                              ),
                            ),
                            if (_selectedTrainerPage + 1 < _items.length)
                              PositionedDirectional(
                                end: 2,
                                top: 30,
                                child: RoundIcon(
                                  icon: Icons.arrow_forward_rounded,
                                  label: 'Next trainer',
                                  onTap: () => _selectPin(
                                    _items[_selectedTrainerPage + 1].id,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              )
            else
              SliverList.separated(
                itemCount: _items.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (_, i) => Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 18),
                  child: _TrainerRow(trainer: _items[i], onTap: () => _open(_items[i].id)),
                ),
              ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Center(
                  child: _loadingMore
                      ? const CircularProgressIndicator(strokeWidth: 2)
                      : const SizedBox(height: 40),
                ),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class _Segmented extends StatelessWidget {
  const _Segmented({required this.map, required this.onChanged});
  final bool map;
  final ValueChanged<bool> onChanged;
  @override
  Widget build(BuildContext context) {
    Widget seg(bool v, IconData i, String l) => Semantics(
          button: true,
          selected: map == v,
          child: GestureDetector(
            onTap: () => onChanged(v),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 160),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: map == v ? P2PAccentPill.decoration(radius: 22) : BoxDecoration(borderRadius: BorderRadius.circular(22)),
              child: Row(children: [
                Icon(i, size: 16, color: map == v ? Colors.white : MP.ink),
                const SizedBox(width: 4),
                Text(l, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5, color: map == v ? Colors.white : MP.ink)),
              ]),
            ),
          ),
        );
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(color: MP.card, borderRadius: BorderRadius.circular(25), border: Border.all(color: MP.line)),
      child: Row(children: [seg(true, Icons.map_outlined, 'Map'), seg(false, Icons.view_list_rounded, 'List')]),
    );
  }
}

class _ModeChip extends StatelessWidget {
  const _ModeChip({required this.label, required this.icon, required this.active, required this.onTap});
  final String label;
  final IconData icon;
  final bool active;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Material(
        color: MP.card,
        shape: StadiumBorder(side: active ? BorderSide.none : const BorderSide(color: MP.line)),
        child: Ink(
          decoration: active ? P2PAccentPill.decoration(radius: 999) : null,
          child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
            child: Row(children: [
              Icon(icon, size: 15, color: active ? Colors.white : MP.ink),
              const SizedBox(width: 6),
              Text(label, style: TextStyle(fontWeight: FontWeight.w600, color: active ? Colors.white : MP.ink, fontSize: 12.5)),
            ]),
          ),
        ),
        ),
      );
}

class MapTrainerCard extends StatelessWidget {
  const MapTrainerCard({
    super.key,
    required this.trainer,
    required this.selected,
    required this.onTap,
  });
  final MarketplaceTrainer trainer;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final price = trainer.fromPriceCents;
    final rating = trainer.rating;
    final reviews = trainer.reviewCount ?? 0;
    final offering = trainer.offering;
    final now = DateTime.now().toUtc();
    final modes = offering?.modes ?? const <String>[];
    final open =
        offering != null &&
        offering.slots.any(
          (slot) =>
              slot.id != null &&
              slot.available &&
              modes.contains(slot.mode) &&
              slot.startsAt.isAfter(now),
        );
    final details = [
      if (trainer.distanceKm != null)
        '${trainer.distanceKm!.toStringAsFixed(1)} km',
      ...?offering?.modes.map(modeLabel),
    ].join(' · ');
    return Material(
      color: MP.card,
      elevation: 2,
      shadowColor: P2PShadows.ambient,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        side: BorderSide(color: selected ? MP.brand : P2PShadows.edge),
        borderRadius: BorderRadius.circular(16),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: TrainerAvatar(
                  name: trainer.name,
                  url: trainer.profileImage,
                  size: 84,
                ),
              ),
              const SizedBox(height: 7),
              Row(
                children: [
                  Flexible(
                    child: Text(
                      trainer.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: MP.ink,
                      ),
                    ),
                  ),
                  if (trainer.isVerified)
                    Icon(
                      Icons.verified_rounded,
                      color: MP.brand,
                      size: 16,
                      semanticLabel: 'Verified',
                    ),
                ],
              ),
              const SizedBox(height: 3),
              Text(
                trainer.specialty.isEmpty ? details : trainer.specialty,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 12,
                  color: MP.muted,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 3),
              if (rating != null && rating > 0 && rating <= 5 && reviews > 0)
                Row(
                  children: [
                    Icon(Icons.star_rounded, color: MP.brand, size: 16),
                    Flexible(
                      child: Text(
                        '${rating.toStringAsFixed(1)} ($reviews ${reviews == 1 ? "review" : "reviews"})',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12, color: MP.ink),
                      ),
                    ),
                  ],
                )
              else if (trainer.specialty.isNotEmpty && details.isNotEmpty)
                Text(
                  details,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12, color: MP.muted),
                ),
              const Spacer(),
              Text(
                price == null ? 'No services' : 'From ${formatCents(price)}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 14,
                  color: MP.ink,
                  fontWeight: FontWeight.w800,
                ),
              ),
              Text(
                open ? 'Open slots' : 'No open slots',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 12, color: open ? MP.ok : MP.muted),
              ),
              const SizedBox(height: 6),
              FilledButton(
                onPressed: onTap,
                style: FilledButton.styleFrom(
                  backgroundColor: MP.brand,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  minimumSize: const Size(0, 44),
                  shape: const StadiumBorder(),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Flexible(
                      child: Text(
                        'Book Now',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    const Icon(Icons.arrow_forward_rounded, size: 18),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TrainerRow extends StatelessWidget {
  const _TrainerRow({required this.trainer, required this.onTap});
  final MarketplaceTrainer trainer;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final o = trainer.offering;
    final price = trainer.fromPriceCents;
    final meta = [
      if (trainer.distanceKm != null) '${trainer.distanceKm!.toStringAsFixed(1)} km',
      ...?o?.modes.map(modeLabel),
    ].join('  |  ');
    final open = o?.slots.where((s) => s.available && s.startsAt.isAfter(DateTime.now().toUtc())).length ?? 0;
    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: MP.cardBox(),
        child: Row(children: [
          TrainerAvatar(name: trainer.name, url: trainer.profileImage, size: 76),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Flexible(
                  child: Text(trainer.name,
                      maxLines: 1, overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: MP.ink)),
                ),
                if (trainer.isVerified) ...[
                  const SizedBox(width: 4),
                  Tooltip(message: 'Verified by the platform', child: Icon(Icons.verified_rounded, size: 16, color: MP.brand)),
                ],
              ]),
              if (trainer.specialty.isNotEmpty)
                Text(trainer.specialty, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: MP.muted, fontSize: 12.5)),
              if (meta.isNotEmpty) ...[
                const SizedBox(height: 3),
                Text(meta, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: MP.ink)),
              ],
              const SizedBox(height: 3),
              Row(children: [
                Container(width: 7, height: 7, decoration: BoxDecoration(shape: BoxShape.circle, color: open > 0 ? MP.ok : MP.muted)),
                const SizedBox(width: 5),
                Flexible(child: Text(open > 0 ? '$open open slot${open == 1 ? '' : 's'}' : 'No open slots published',
                    maxLines: 1, overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: open > 0 ? MP.ok : MP.muted))),
              ]),
            ]),
          ),
          const SizedBox(width: 8),
          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            if (price != null) ...[
              const Text('from', style: TextStyle(fontSize: 10.5, color: MP.muted)),
              Text(formatCents(price), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17, color: MP.ink)),
            ] else
              const Text('No services', style: TextStyle(fontSize: 11, color: MP.muted)),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(20), border: Border.all(color: MP.brand)),
              child: Text('View', style: TextStyle(color: MP.brand, fontWeight: FontWeight.w700)),
            ),
          ]),
        ]),
      ),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({required this.onCatalog});
  final VoidCallback onCatalog;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.all(28),
        child: Column(children: [
          Icon(Icons.person_search_rounded, size: 44, color: MP.brand),
          const SizedBox(height: 10),
          const Text('No bookable trainers match yet',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: MP.ink)),
          const SizedBox(height: 6),
          const Text('Trainers appear here once they publish services and open times. The full coach catalog is still available.',
              textAlign: TextAlign.center, style: TextStyle(color: MP.muted)),
          const SizedBox(height: 14),
          PillButton(label: 'Browse full catalog', outlined: true, onTap: onCatalog),
        ]),
      );
}
