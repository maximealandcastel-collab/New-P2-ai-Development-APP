import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_bookings_screen.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_ui.dart';

/// Trainer side: own offering (venue, services, UTC availability) and
/// incoming bookings. Approvals (home visits, video, verification) are
/// read-only here and can never be self-granted.
class MarketplaceTrainerManageScreen extends StatefulWidget {
  const MarketplaceTrainerManageScreen({super.key, this.service});
  final MarketplaceService? service;
  @override
  State<MarketplaceTrainerManageScreen> createState() => _M();
}

class _M extends State<MarketplaceTrainerManageScreen> {
  late final MarketplaceService _svc = widget.service ?? MarketplaceService.instance;
  bool _bookingsTab = true;
  OwnOffering? _own;
  Offering? _draft;
  String? _error;
  bool _saving = false;
  final _venue = TextEditingController(), _addr = TextEditingController(), _tz = TextEditingController();
  final _lat = TextEditingController(), _lng = TextEditingController(), _radius = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in [_venue, _addr, _tz, _lat, _lng, _radius]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final o = await _svc.myOffering();
      if (!mounted) return;
      final d = o.offering ?? Offering(trainerId: o.trainerId ?? '', timezone: DateTime.now().timeZoneName);
      setState(() {
        _own = o;
        _draft = d;
        _venue.text = d.venueName;
        _addr.text = d.venueAddress;
        _tz.text = d.timezone;
        _lat.text = d.latitude?.toString() ?? '';
        _lng.text = d.longitude?.toString() ?? '';
        _radius.text = d.serviceRadiusKm == 0 ? '' : d.serviceRadiusKm.toString();
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
  }

  Future<void> _save() async {
    final d = _draft!;
    final lat = double.tryParse(_lat.text.trim()), lng = double.tryParse(_lng.text.trim());
    if ((lat == null) != (lng == null) || (lat != null && (lat.abs() > 90 || lng!.abs() > 180))) {
      showMpError('Enter both venue latitude and longitude, or leave both empty.');
      return;
    }
    setState(() => _saving = true);
    try {
      final r = await _svc.saveMyOffering(d.copyWith(
        venueName: _venue.text.trim(),
        venueAddress: _addr.text.trim(),
        timezone: _tz.text.trim().isEmpty ? 'UTC' : _tz.text.trim(),
        latitude: lat,
        longitude: lng,
        clearCoordinates: lat == null,
        serviceRadiusKm: double.tryParse(_radius.text.trim()) ?? 0,
      ));
      if (mounted) setState(() {
        _own = r;
        _draft = r.offering ?? _draft;
      });
      showSaved();
    } catch (e) {
      showMpError(e);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void showSaved() => ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Offering saved')));

  Future<void> _editService([int? index]) async {
    final d = _draft!;
    final existing = index == null ? null : d.services[index];
    var mode = existing?.mode ?? 'gym';
    final dur = TextEditingController(text: '${existing?.durationMinutes ?? 60}');
    final price = TextEditingController(text: existing == null ? '' : (existing.priceCents / 100).toStringAsFixed(2));
    final saved = await showDialog<OfferedService>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => AlertDialog(
          title: Text(existing == null ? 'Add service' : 'Edit service'),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            DropdownButtonFormField<String>(
              value: mode,
              decoration: const InputDecoration(labelText: 'Mode'),
              items: [for (final m in const ['gym', 'home', 'virtual']) DropdownMenuItem(value: m, child: Text(modeLabel(m)))],
              onChanged: (v) => set(() => mode = v ?? mode),
            ),
            TextField(controller: dur, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Duration (minutes)')),
            TextField(controller: price, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: const InputDecoration(labelText: 'Price (USD)', prefixText: r'$ ')),
          ]),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            TextButton(
              onPressed: () {
                final m = int.tryParse(dur.text.trim());
                final p = double.tryParse(price.text.trim());
                if (m == null || m < 15 || m > 240 || p == null || p < 0) return;
                Navigator.pop(ctx, OfferedService(mode: mode, durationMinutes: m, priceCents: (p * 100).round()));
              },
              child: const Text('Done'),
            ),
          ],
        ),
      ),
    );
    dur.dispose();
    price.dispose();
    if (saved == null) return;
    final list = [...d.services];
    index == null ? list.add(saved) : list[index] = saved;
    setState(() => _draft = d.copyWith(services: list));
  }

  Future<void> _addSlot() async {
    final d = _draft!;
    final now = DateTime.now();
    final day = await showDatePicker(context: context, firstDate: now, lastDate: now.add(const Duration(days: 120)), initialDate: now);
    if (day == null || !mounted) return;
    final t = await showTimePicker(context: context, initialTime: const TimeOfDay(hour: 9, minute: 0));
    if (t == null || !mounted) return;
    if (d.services.isEmpty) {
      showMpError('Add a service first so the slot has a mode and duration.');
      return;
    }
    final svc = d.services.length == 1
        ? d.services.first
        : await showDialog<OfferedService>(
            context: context,
            builder: (ctx) => SimpleDialog(title: const Text('Choose a session service'), children: [
              for (final s in d.services) SimpleDialogOption(
                onPressed: () => Navigator.pop(ctx, s),
                child: Text('${modeLabel(s.mode)} · ${s.durationMinutes} min · ${formatCents(s.priceCents)}'),
              ),
            ]),
          );
    if (svc == null || !mounted) return;
    final mode = svc.mode;
    final start = DateTime(day.year, day.month, day.day, t.hour, t.minute);
    if (!start.isAfter(DateTime.now())) {
      showMpError('Slots must start in the future.');
      return;
    }
    final slot = MarketplaceSlot(
      startsAt: start.toUtc(),
      endsAt: start.add(Duration(minutes: svc.durationMinutes)).toUtc(),
      mode: mode,
    );
    setState(() => _draft = d.copyWith(slots: [...d.slots, slot]));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: MP.canvas,
        body: SafeArea(
          child: Column(children: [
            const MPHeader(),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 4, 18, 8),
              child: Row(children: [
                const Expanded(child: Text('Trainer bookings', style: TextStyle(fontSize: 23, fontWeight: FontWeight.w800))),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18),
              child: Row(children: [
                Expanded(child: ChoiceTile(icon: Icons.event_note_rounded, title: 'Bookings', subtitle: 'Requests and sessions', selected: _bookingsTab, onTap: () => setState(() => _bookingsTab = true))),
                const SizedBox(width: 8),
                Expanded(child: ChoiceTile(icon: Icons.tune_rounded, title: 'Offering', subtitle: 'Services and availability', selected: !_bookingsTab, onTap: () => setState(() => _bookingsTab = false))),
              ]),
            ),
            const SizedBox(height: 10),
            Expanded(
              child: _bookingsTab
                  ? Column(children: [
                      const Padding(
                        padding: EdgeInsets.fromLTRB(18, 0, 18, 8),
                        child: BlockerNote(icon: Icons.insights_outlined, title: 'Earnings and demand maps are not available', body: 'Paid checkout is not configured, so no earnings exist to report. Demand heatmaps are not offered.'),
                      ),
                      const Expanded(child: MarketplaceBookingsScreen(trainerView: true, embedded: true)),
                    ])
                  : _offering(),
            ),
          ]),
        ),
      );

  Widget _offering() {
    if (_error != null) return ErrorRetry(message: _error!, onRetry: _load);
    final d = _draft;
    if (d == null) return const SkeletonList(count: 3);
    if (_own?.trainerId == null) {
      return const Padding(
        padding: EdgeInsets.all(18),
        child: BlockerNote(title: 'No trainer profile linked', body: 'This account is not linked to a trainer profile in your gym, so there is no offering to manage.'),
      );
    }
    final now = DateTime.now().toUtc();
    final slots = [...d.slots]..sort((a, b) => a.startsAt.compareTo(b.startsAt));
    InputDecoration dec(String l, [String? h]) => InputDecoration(labelText: l, helperText: h, filled: true, fillColor: MP.card, border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)));
    return ListView(padding: const EdgeInsets.fromLTRB(18, 0, 18, 30), children: [
      SwitchListTile.adaptive(
        contentPadding: EdgeInsets.zero,
        activeColor: MP.brand,
        value: d.enabled,
        onChanged: (v) => setState(() => _draft = d.copyWith(enabled: v)),
        title: const Text('Accept marketplace bookings', style: TextStyle(fontWeight: FontWeight.w700)),
        subtitle: const Text('Your listing also requires active, verified trainer status set by the gym.'),
      ),
      Wrap(spacing: 8, runSpacing: 8, children: [
        _approval('Home visits', d.homeVisitsApproved),
        _approval('Video sessions', d.videoReady),
      ]),
      const SizedBox(height: 4),
      const Text('Approvals are granted by your gym and cannot be changed here.', style: TextStyle(fontSize: 11.5, color: MP.muted)),
      const SizedBox(height: 16),
      const Text('Business venue', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
      const SizedBox(height: 8),
      TextField(controller: _venue, decoration: dec('Venue name')),
      const SizedBox(height: 8),
      TextField(controller: _addr, decoration: dec('Venue address', 'Public business address only. Never a home address.')),
      const SizedBox(height: 8),
      Row(children: [
        Expanded(child: TextField(controller: _lat, keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true), decoration: dec('Latitude'))),
        const SizedBox(width: 8),
        Expanded(child: TextField(controller: _lng, keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true), decoration: dec('Longitude'))),
      ]),
      const SizedBox(height: 8),
      Row(children: [
        Expanded(child: TextField(controller: _tz, decoration: dec('Time zone', 'e.g. America/New_York'))),
        const SizedBox(width: 8),
        Expanded(child: TextField(controller: _radius, keyboardType: TextInputType.number, decoration: dec('Service radius km'))),
      ]),
      const SizedBox(height: 18),
      Row(children: [
        const Expanded(child: Text('Services and pricing', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
        TextButton.icon(onPressed: () => _editService(), icon: Icon(Icons.add, color: MP.brand), label: Text('Add', style: TextStyle(color: MP.brand))),
      ]),
      if (d.services.isEmpty) const Text('No services yet.', style: TextStyle(color: MP.muted)),
      for (var i = 0; i < d.services.length; i++)
        Card(
          color: MP.card,
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: const BorderSide(color: MP.line)),
          child: ListTile(
            title: Text('${modeLabel(d.services[i].mode)} - ${d.services[i].durationMinutes} min'),
            subtitle: Text(formatCents(d.services[i].priceCents)),
            onTap: () => _editService(i),
            trailing: IconButton(
              tooltip: 'Remove service',
              icon: const Icon(Icons.delete_outline_rounded),
              onPressed: () => setState(() => _draft = d.copyWith(services: [...d.services]..removeAt(i))),
            ),
          ),
        ),
      const SizedBox(height: 18),
      Row(children: [
        const Expanded(child: Text('Availability', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
        TextButton.icon(onPressed: _addSlot, icon: Icon(Icons.add, color: MP.brand), label: Text('Add slot', style: TextStyle(color: MP.brand))),
      ]),
      const Text('Entered in your device time, stored in UTC. Booked slots are locked.', style: TextStyle(fontSize: 11.5, color: MP.muted)),
      if (slots.isEmpty) const Padding(padding: EdgeInsets.only(top: 6), child: Text('No open times.', style: TextStyle(color: MP.muted))),
      for (final s in slots)
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(s.available ? Icons.schedule_rounded : Icons.lock_outline_rounded, color: s.available ? MP.brand : MP.muted),
          title: Text('${fmtDate(s.startsAt)}  ${fmtTime(s.startsAt)}'),
          subtitle: Text('${modeLabel(s.mode)}${s.available ? '' : ' - reserved'}${s.startsAt.isBefore(now) ? ' - past' : ''}'),
          trailing: s.available && s.startsAt.isAfter(now)
              ? IconButton(
                  tooltip: 'Remove slot',
                  icon: const Icon(Icons.close_rounded),
                  onPressed: () => setState(() => _draft = d.copyWith(slots: [...d.slots]..remove(s))),
                )
              : null,
        ),
      const SizedBox(height: 20),
      PillButton(label: 'Save offering', icon: Icons.save_outlined, busy: _saving, onTap: _save),
    ]);
  }

  Widget _approval(String l, bool ok) => Chip(
        avatar: Icon(ok ? Icons.check_circle_rounded : Icons.hourglass_empty_rounded, size: 16, color: ok ? MP.ok : MP.muted),
        label: Text('$l: ${ok ? 'approved' : 'not approved'}'),
        backgroundColor: MP.card,
        side: const BorderSide(color: MP.line),
      );
}
