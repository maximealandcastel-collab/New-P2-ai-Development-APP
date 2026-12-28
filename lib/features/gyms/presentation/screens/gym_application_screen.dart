import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/core/routes/directory_access.dart';
import 'dart:math' show Random;
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import '../../services/gym_location_service.dart';
import 'dart:async';
import 'dart:io';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/themes/enterprise_gym_theme.dart';
import 'package:pler_to_pler_app/core/themes/logo_palette_suggestion.dart';
import '../../data/services/enterprise_service.dart';
import '../../data/models/tenant_configuration.dart';
import '../../data/models/enterprise_gym_model.dart';
import 'franchise_directory_screen.dart';
import '../widgets/tenant_image.dart';

class GymApplicationScreen extends StatefulWidget {
  final EnterpriseGymModel? initialGym;
  final VoidCallback? onPreviewEnd;
  const GymApplicationScreen({super.key, this.initialGym, this.onPreviewEnd});
  bool get preview => onPreviewEnd != null;
  @override
  State<GymApplicationScreen> createState() => _GymApplicationScreenState();
}

class _GymApplicationScreenState extends State<GymApplicationScreen> {
  static const orange = Color(0xFFFF6833),
      ink = Color(0xFF111827),
      muted = Color(0xFF697386),
      soft = Color(0xFF99A1B1);
  static const types = [
    'Full-Service Gym',
    'Boutique Studio',
    'CrossFit Affiliate',
    'Run / Cycling Club',
    'Martial Arts',
    'Swim / Aquatics',
    'Corporate Wellness',
    'Other',
  ];
  static const palette = [
    0xFFFF6B35,
    0xFFE53E3E,
    0xFF0056AB,
    0xFF1A1A1A,
    0xFF287F7F,
    0xFF752B90,
    0xFF2B6CB0,
    0xFF276749,
    0xFFC05621,
    0xFFB7791F,
    0xFFCC0000,
    0xFF553C9A,
  ];
  final fields = <String, TextEditingController>{
    for (final key in [
      'gymName',
      'website',
      'logoUrl',
      'shortCode',
      'city',
      'state',
      'representativeName',
      'workEmail',
      'phone',
    ])
      key: TextEditingController(),
  };
  // A new gym has a neutral preview until its owner selects a color or its
  // uploaded logo supplies a suggestion. P2P orange never becomes its default.
  final primary = TextEditingController(text: '#565B63'),
      secondary = TextEditingController(text: '#565B63');
  final addressSearch = TextEditingController();
  bool fillingGymLocation = false;
  String? gymLocationError;
  double? searchLat, searchLng;
  final form = GlobalKey<FormState>();
  final scroll = ScrollController();
  Timer? debounce;
  int step = 0, generation = 0;

  String? gymType, tier, tenantId, receipt, error, searchError, cursor;
  bool loading = false, sending = false, authorized = false, codeEdited = false;
  static const roles = ['Owner', 'Manager', 'Director', 'General manager', 'Other representative'];
  String? contactRole;
  bool directoryOpen = false;
  String? demoCode;
  final memberInput = TextEditingController();
  DateTime? demoExpiry;
  String? codeError;

  void tryMemberCode() {
    FocusScope.of(context).unfocus();
    if (!widget.preview || demoCode == null || demoExpiry != null) return;
    setState(() {
      if (memberInput.text.trim().toUpperCase() != demoCode) {
        codeError = 'Enter the code shown for this gym.';
        return;
      }
      final now = DateTime.now();
      final last = DateTime(now.year, now.month + 2, 0).day;
      demoExpiry = DateTime(now.year, now.month + 1, now.day > last ? last : now.day);
      codeError = null;
    });
  }

  bool uploadingLogo = false;
  bool colorManuallyEdited = false;
  XFile? selectedLogo;
  EnterpriseGymModel? selectedBranch;
  List<TenantConfiguration> matches = [];
  String text(String key) => fields[key]!.text.trim();
  String get logoPreviewSource {
    final uploaded = text('logoUrl');
    if (uploaded.isNotEmpty) return uploaded;
    final gym = selectedBranch;
    if (gym == null) return '';
    return gym.logoAssetPath.isNotEmpty ? gym.logoAssetPath : gym.logoUrl;
  }
  Color? parseColor(String value) => RegExp(r'^#[0-9a-fA-F]{6}$').hasMatch(value)
      ? Color(0xFF000000 | int.parse(value.substring(1), radix: 16))
      : null;
  Color get brand => parseColor(primary.text) ?? EnterpriseGymTheme.neutralGraphite;
  EnterpriseGymTheme get previewTheme => EnterpriseGymTheme.fromColors(
    primary: parseColor(primary.text),
    secondary: parseColor(secondary.text),
  );
  Color get brandText =>
      ThemeData.estimateBrightnessForColor(brand) == Brightness.dark ? Colors.white : ink;
  bool get valid =>
      !uploadingLogo &&
      switch (step) {
        0 =>
          text('gymName').length >= 2 &&
              gymType != null &&
              text('city').isNotEmpty &&
              text('state').isNotEmpty,
        1 =>
          contactRole != null &&
              text('representativeName').isNotEmpty &&
              text('workEmail').isNotEmpty &&
              text('phone').isNotEmpty,
        2 =>
          tier != null &&
              authorized &&
              RegExp(r'^[A-Za-z0-9]{2,5}$').hasMatch(text('shortCode')) &&
              parseColor(primary.text) != null &&
              parseColor(secondary.text) != null,
        _ => true,
      };

  @override
  void initState() {
    super.initState();
    if (widget.preview) {
      fields['gymName']!.text = 'Summit Fitness';
      fields['shortCode']!.text = 'SF';
      fields['city']!.text = 'Austin';
      fields['state']!.text = 'TX';
      fields['representativeName']!.text = 'Alex Johnson';
      fields['workEmail']!.text = 'alex@example.com';
      fields['phone']!.text = '5125550145';
      gymType = types.first;
      contactRole = 'Manager';
      tier = 'starter';
      return;
    }
    final gym = widget.initialGym;
    if (gym != null) {
      selectedBranch = gym;
      fields['gymName']!.text = gym.name;
      tenantId = gym.tenantId;
      fields['logoUrl']!.text = gym.remoteLogoUrl;
      final shortCode = gym.initials.replaceAll(RegExp(r'[^A-Za-z0-9]'), '');
      fields['shortCode']!.text = shortCode.substring(0, shortCode.length.clamp(0, 5));
      fields['city']!.text = gym.city;
      fields['state']!.text = gym.state;
      primary.text =
          '#${gym.brandColor.toARGB32().toRadixString(16).padLeft(8, '0').substring(2).toUpperCase()}';
      secondary.text =
          '#${gym.accentColor.toARGB32().toRadixString(16).padLeft(8, '0').substring(2).toUpperCase()}';
      colorManuallyEdited = true;
      gymType = types.contains(gym.category) ? gym.category : 'Other';
      codeEdited = true;
    }
  }

  @override
  void dispose() {
    memberInput.dispose();
    debounce?.cancel();
    generation++;
    for (final controller in [...fields.values, primary, secondary, addressSearch]) {
      controller.dispose();
    }
    scroll.dispose();
    super.dispose();
  }

  void gymNameChanged() {
    if (selectedBranch != null) {
      fields['logoUrl']!.clear();
      selectedLogo = null;
      primary.text = secondary.text = '#565B63';
      colorManuallyEdited = codeEdited = false;
    }
    tenantId = null;
    selectedBranch = null;
    if (!codeEdited) {
      final words = text('gymName')
          .toUpperCase()
          .replaceAll(RegExp(r'[^A-Z0-9 ]'), '')
          .split(' ')
          .where((s) => s.isNotEmpty)
          .toList();
      final code = words.length > 1 ? words.map((w) => w[0]).join() : words.join();
      fields['shortCode']!.text = code.isEmpty
          ? ''
          : (code.length == 1 ? '${code}G' : code).substring(
              0,
              (code.length == 1 ? 2 : code.length).clamp(0, 5),
            );
    }
    setState(() {});
  }

  void _chooseBranch(EnterpriseGymModel gym) {
    setState(() {
      selectedLogo = null;
      selectedBranch = gym;
      tenantId = gym.tenantId;
      fields['gymName']!.text = gym.name;
      fields['city']!.text = gym.city;
      fields['state']!.text = gym.state;
      fields['logoUrl']!.text = gym.remoteLogoUrl;
      primary.text = hex(gym.brandColor);
      secondary.text = hex(gym.accentColor);
      colorManuallyEdited = true;
      gymType = types.contains(gym.category) ? gym.category : 'Other';
      final code = gym.initials.replaceAll(RegExp(r'[^A-Za-z0-9]'), '');
      fields['shortCode']!.text = code.length >= 2
          ? code.substring(0, code.length.clamp(2, 5))
          : '${code}G';
      directoryOpen = false;
    });
  }

  Future<void> _browseFranchises() async {
    if (!canBrowseDirectory) return;
    final selected = await Navigator.of(context).push<EnterpriseGymModel>(
      MaterialPageRoute(
        builder: (_) =>
            FranchiseDirectoryScreen(ownerMode: true, initialGyms: EnterpriseGymModel.partners),
      ),
    );
    if (selected != null && mounted) _chooseBranch(selected);
  }

  Future<void> fillGymLocation() async {
    if (fillingGymLocation || selectedBranch != null) return;
    final oldCity = text('city');
    final oldState = text('state');
    setState(() {
      fillingGymLocation = true;
      gymLocationError = null;
    });
    try {
      final position = await GymLocationService().getCurrentPosition();
      if (!mounted) return;
      if (position == null) throw StateError('Location unavailable');
      final location = await EnterpriseService.instance.reverseGymLocation(
        position.latitude,
        position.longitude,
      );
      if (!mounted || selectedBranch != null ||
          text('city') != oldCity || text('state') != oldState) return;
      setState(() {
        fields['city']!.text = location.city;
        fields['state']!.text = location.state;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          gymLocationError = 'Could not fill in your location. Enter city and state manually.';
        });
      }
    } finally {
      if (mounted) setState(() => fillingGymLocation = false);
    }
  }

  void addressChanged() {
    searchLat = null;
    searchLng = null;
    debounce?.cancel();
    generation++;
    setState(() {
      matches = [];
      loading = true;
      searchError = null;
    });
    debounce = Timer(const Duration(milliseconds: 500), loadGyms);
  }

  Future<void> pickLogo() async {
    XFile? picked;
    try {
      picked = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 1200,
        maxHeight: 1200,
        imageQuality: 88,
      );
    } catch (_) {
      if (mounted)
        setState(() => error = 'Could not open your photo library. Check photo access and retry.');
      return;
    }
    if (picked == null || !mounted) return;
    final previousLogo = selectedLogo;
    final previousColor = primary.text;
    setState(() {
      selectedLogo = picked;
      uploadingLogo = true;
      error = null;
    });
    try {
      // This is a local suggestion, not an alteration of the source logo.
      // Server approval remains authoritative for the activated tenant.
      if (!colorManuallyEdited && selectedBranch == null) {
        final suggested = await LogoPaletteSuggestion.fromBytes(await picked.readAsBytes());
        if (mounted && suggested != null && !colorManuallyEdited) {
          setState(() => primary.text = hex(suggested));
        }
      }
      if (widget.preview || !mounted) return;
      final logoUrl = await EnterpriseService.instance.uploadGymLogo(picked.path);
      if (!mounted) return;
      setState(() => fields['logoUrl']!.text = logoUrl);
    } catch (failure) {
      if (!mounted) return;
      setState(() {
        selectedLogo = previousLogo;
        if (!colorManuallyEdited) primary.text = previousColor;
        error = failure is EnterpriseException && failure.status == 401
            ? 'Sign in to upload a logo. You can also continue without one.'
            : 'Unable to use this logo. Try another JPG, PNG or WebP image.';
      });
    } finally {
      if (mounted) setState(() => uploadingLogo = false);
    }
  }

  Future<void> loadGyms({bool more = false}) async {
    if (widget.preview || !canBrowseDirectory) return;
    final version = ++generation;
    setState(() {
      loading = true;
      searchError = null;
      if (!more) {
        matches = [];
        cursor = null;
      }
    });
    try {
      final items = await EnterpriseService.instance.searchFacilities(
        addressSearch.text,
        latitude: searchLat,
        longitude: searchLng,
      );
      if (mounted && version == generation)
        setState(() {
          matches = more ? [...matches, ...items] : items;
          cursor = null;
        });
    } catch (_) {
      if (mounted && version == generation)
        setState(
          () => searchError = 'Search is unavailable. Retry or submit your gym details for review.',
        );
    } finally {
      if (mounted && version == generation) setState(() => loading = false);
    }
  }

  void go(int value) {
    FocusScope.of(context).unfocus();
    setState(() {
      step = value;
      error = null;
    });
    if (scroll.hasClients) scroll.jumpTo(0);
  }

  Future<void> next() async {
    if (!valid || sending) return;
    if (!(form.currentState?.validate() ?? false)) return;
    if (step == 1 &&
        (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(text('workEmail')) ||
            text('phone').replaceAll(RegExp(r'\D'), '').length < 7)) {
      setState(() => error = 'Check the email address and phone number.');
      return;
    }
    if (step < 2) {
      go(step + 1);
      return;
    }
    if (widget.preview) {
      setState(() => sending = true);
      await Future<void>.delayed(const Duration(milliseconds: 450));
      if (!mounted) return;
      // Local preview only. Never use this value as a credential.
      demoCode = 'DEMO-${100000 + Random.secure().nextInt(900000)}';
      sending = false;
      go(3);
      return;
    }
    setState(() {
      sending = true;
      error = null;
    });
    try {
      final id =
          receipt ??
          await EnterpriseService.instance.submitGymApplication({
            'schemaVersion': 2,
            'contactRole': contactRole,
            'contactName': text('representativeName'),
            'contactEmail': text('workEmail'),
            for (final entry in fields.entries) entry.key: entry.value.text.trim(),
            'shortCode': text('shortCode').toUpperCase(),
            'primaryColor': primary.text.toUpperCase(),
            'secondaryColor': secondary.text.toUpperCase(),
            'gymType': gymType,
            if (selectedBranch != null) 'locationCount': 1,
            'tier': tier,
            'authorizedRepresentative': authorized,
            'reviewConsent': authorized,
            if (tenantId != null) 'tenantId': tenantId,
            if (selectedBranch != null) ...{
              'franchiseId': selectedBranch!.franchiseId.isNotEmpty
                  ? selectedBranch!.franchiseId
                  : selectedBranch!.franchiseKey,
              'franchiseName': selectedBranch!.displayFranchiseName,
              'locationId': selectedBranch!.id,
              'locationAddress': selectedBranch!.address,
            },
          });
      receipt = id;
      if (mounted) {
        receipt = id;
        go(3);
      }
    } catch (_) {
      if (mounted)
        setState(
          () => error = receipt != null
              ? 'Your application was submitted. Open My Applications to check its status.'
              : 'We couldn’t submit your partnership. Your details are still here. Please try again.',
        );
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final allowSearch = !widget.preview && canBrowseDirectory;
    const titles = ['Your gym', 'Who’s setting up the gym?', 'Make it yours'];
    const labels = ['Gym details', 'Gym contact', 'Member experience'];
    final descriptions = [
      widget.preview
          ? 'Try the sample gym or change the details. This demo stays on your device.'
          : allowSearch
          ? 'Enter your gym’s name and location, or find an existing branch.'
          : 'Enter your gym’s name and location.',
      'Choose your role and enter the contact details for this location.',
      'Set the name, logo, and colors that members will see in your gym’s white-label app. The app is licensed by P2P FitTech AI after approval and activation.',
    ];
    return PopScope(
      canPop: !sending && (receipt != null || step == 0 || step == 3),
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop && !sending) go(step - 1);
      },
      child: PearlScaffold(
        backgroundColor: const Color(0xFFF5F5F7),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 600),
              child: Form(
                key: form,
                child: ListView(
                  controller: scroll,
                  padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
                  children: [
                    Row(
                      children: [
                        TextButton.icon(
                          onPressed: sending
                              ? null
                              : () {
                                  if (receipt != null || step == 0 || step == 3) {
                                    Navigator.pop(context);
                                  } else {
                                    go(step - 1);
                                  }
                                },
                          icon: const Icon(Icons.arrow_back, size: 18),
                          label: const Text('Back'),
                          style: TextButton.styleFrom(foregroundColor: muted),
                        ),
                        const Spacer(),
                        Text(
                          step == 3 ? 'Complete' : 'Step ${step + 1} of 3',
                          style: const TextStyle(color: soft, fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: step == 3 ? 1 : (step + 1) / 3,
                        minHeight: 4,
                        color: orange,
                        backgroundColor: const Color(0xFFF0F1F3),
                      ),
                    ),
                    const SizedBox(height: 30),
                    if (step < 3) ...[
                      caption(labels[step], color: orange),
                      const SizedBox(height: 12),
                      Text(
                        titles[step],
                        style: const TextStyle(
                          color: ink,
                          fontSize: 26,
                          height: 1.2,
                          fontWeight: AppFontWeight.title,
                          letterSpacing: -.7,
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        descriptions[step],
                        style: const TextStyle(color: muted, fontSize: 16, height: 1.5),
                      ),
                      const SizedBox(height: 30),
                    ],
                    if (step == 0) ...[
                      if (allowSearch)
                        TextButton.icon(
                          icon: const Icon(Icons.search),
                          label: Text(directoryOpen ? 'Hide search' : 'Find an existing gym'),
                          onPressed: () {
                            setState(() => directoryOpen = !directoryOpen);
                            if (directoryOpen) loadGyms();
                          },
                        ),
                      if (allowSearch && directoryOpen) ...[
                        OutlinedButton.icon(
                          onPressed: _browseFranchises,
                          icon: const Icon(Icons.business_outlined),
                          label: const Text('Browse franchise cities and branches'),
                        ),
                        if (selectedBranch != null)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 10),
                            child: Text(
                              'Selected branch: ${selectedBranch!.name} · ${selectedBranch!.address.isNotEmpty ? selectedBranch!.address : selectedBranch!.city}',
                              style: const TextStyle(color: muted, fontSize: 13),
                            ),
                          ),
                        TextField(
                          controller: addressSearch,
                          decoration: const InputDecoration(
                            labelText: 'Find gyms by US address or ZIP',
                            hintText: '123 Main St, Austin, TX or 78701',
                          ),
                          onChanged: (_) => addressChanged(),
                        ),
                        TextButton.icon(
                          icon: const Icon(Icons.my_location),
                          label: const Text('Use my location'),
                          onPressed: loading
                              ? null
                              : () async {
                                  debounce?.cancel();
                                  setState(() => loading = true);
                                  final position = await GymLocationService().getCurrentPosition();
                                  if (!mounted) return;
                                  if (position == null) {
                                    setState(() {
                                      loading = false;
                                      searchError =
                                          'Location unavailable. Enter a US address or ZIP.';
                                    });
                                    return;
                                  }
                                  searchLat = position.latitude;
                                  searchLng = position.longitude;
                                  addressSearch.clear();
                                  await loadGyms();
                                },
                        ),
                        if (matches.isNotEmpty) const Text('Google Maps'),
                        if (loading) const LinearProgressIndicator(),
                        if (searchError != null)
                          TextButton(onPressed: loadGyms, child: Text(searchError!)),
                        ...matches
                            .expand((g) => g.toGyms(isActivated: false))
                            .map(
                              (gym) => Card(
                                elevation: 0,
                                color: Colors.white,
                                child: ListTile(
                                  title: Text(gym.name),
                                  subtitle: Text(
                                    '${gym.address.isNotEmpty ? gym.address + '\n' : ''}Request a claim • ownership verification required',
                                  ),
                                  trailing: Icon(
                                    selectedBranch?.id == gym.id
                                        ? Icons.check_circle
                                        : Icons.radio_button_unchecked,
                                    color: orange,
                                  ),
                                  onTap: () => _chooseBranch(gym),
                                ),
                              ),
                            ),
                        if (cursor != null)
                          TextButton(
                            onPressed: loading ? null : () => loadGyms(more: true),
                            child: const Text('More gyms'),
                          ),
                      ],
                      field(
                        'gymName',
                        'GYM NAME',
                        'Your gym name',
                        onChanged: (_) => gymNameChanged(),
                      ),
                      if (!widget.preview && selectedBranch == null)
                        TextButton.icon(
                          onPressed: fillingGymLocation ? null : fillGymLocation,
                          icon: const Icon(Icons.my_location_outlined),
                          label: Text(fillingGymLocation
                              ? 'Finding city and state…'
                              : 'Use my location to fill city and state'),
                        ),
                      if (gymLocationError != null && selectedBranch == null)
                        Text(gymLocationError!, style: const TextStyle(color: muted)),
                      field('city', 'CITY', 'Austin'),
                      field('state', 'STATE / REGION', 'TX'),
                      choice('Gym type', gymType, types, (value) => gymType = value),
                    ],
                    if (step == 1) ...[
                      field('representativeName', 'FULL NAME', 'Full name'),
                      choice('Your role', contactRole, roles, (value) => contactRole = value),
                      field('workEmail', 'WORK EMAIL', 'you@example.com'),
                      field('phone', 'PHONE NUMBER', 'Phone number'),
                    ],
                    if (step == 2) ...[
                      logoPicker(),
                      const SizedBox(height: 16),
                      caption('PRIMARY BRAND COLOR'),
                      const SizedBox(height: 12),
                      for (var i = 0; i < palette.length; i += 6)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Row(
                            children: [
                              for (var j = 0; j < 6; j++) ...[
                                if (j > 0) const SizedBox(width: 8),
                                Expanded(
                                  child: AspectRatio(
                                    aspectRatio: 1,
                                    child: Semantics(
                                      selected: brand == Color(palette[i + j]),
                                      button: true,
                                      label: 'Brand color ${hex(Color(palette[i + j]))}',
                                      child: InkWell(
                                        onTap: () => setState(() {
                                          colorManuallyEdited = true;
                                          primary.text = hex(Color(palette[i + j]));
                                        }),
                                        child: Container(
                                          decoration: BoxDecoration(
                                            color: Color(palette[i + j]),
                                            borderRadius: BorderRadius.circular(15),
                                            border: Border.all(
                                              color: brand == Color(palette[i + j])
                                                  ? ink
                                                  : Colors.transparent,
                                              width: 3,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),

                      ExpansionTile(
                        tilePadding: EdgeInsets.zero,
                        title: const Text('Customize colors and initials'),
                        initiallyExpanded: !RegExp(
                          r'^[A-Za-z0-9]{2,5}$',
                        ).hasMatch(text('shortCode')),
                        children: [
                          colorField(primary, 'Primary color hex'),
                          const SizedBox(height: 16),
                          colorField(secondary, 'Accent color hex'),
                          const SizedBox(height: 16),
                          field(
                            'shortCode',
                            'GYM INITIALS',
                            'GYM',
                            onChanged: (_) {
                              codeEdited = true;
                              setState(() {});
                            },
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      preview(),
                      const SizedBox(height: 18),
                      choice(
                        'Gym plan',
                        tier,
                        const ['starter', 'pro'],
                        (value) => tier = value,
                        names: const ['Starter', 'Elite'],
                      ),
                      if (tier != null)
                        Text(
                          tier == 'starter'
                              ? 'Gym subscription · 1 month free, then \$49.99/month.'
                              : 'Gym subscription · \$306 setup, then \$120/month.',
                        ),
                      CheckboxListTile(
                        contentPadding: EdgeInsets.zero,
                        value: authorized,
                        onChanged: sending
                            ? null
                            : (value) => setState(() => authorized = value ?? false),
                        title: Text(
                          widget.preview
                              ? 'Confirm the sample details for this demo.'
                              : 'I am authorized to represent this gym and consent to partnership and licensing review.',
                          style: TextStyle(color: muted, fontSize: 13),
                        ),
                      ),
                      Text(
                        widget.preview
                            ? 'Preview only. No application, subscription or payment will be created.'
                            : 'Submit your application first. After ownership verification, subscribe with Apple from My Applications. No payment is taken on submission.',
                        style: TextStyle(color: muted, fontSize: 12),
                      ),
                    ],

                    if (step == 3) ...[
                      Center(child: selectedLogo != null || logoPreviewSource.isNotEmpty
                        ? Container(width: 88, height: 88, padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: brand.withOpacity(.25))),
                            child: selectedLogo != null
                              ? Image.file(File(selectedLogo!.path), fit: BoxFit.contain)
                              : TenantImage(logoPreviewSource, fit: BoxFit.contain))
                        : Icon(Icons.check_circle_outline, color: brand, size: 54)),
                      const SizedBox(height: 16),
                      Text(
                        widget.preview ? 'Gym onboarded' : 'Application received',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 25,
                          fontWeight: FontWeight.w600,
                          color: ink,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        "${text('gymName')} · ${text('city')}, ${text('state')}",
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 20),
                      if (widget.preview && demoCode != null)
                        demoAccess()
                      else ...[
                        const Text('Pending review', style: TextStyle(fontWeight: FontWeight.w600)),
                        const Text(
                          'Check My Applications for approval and activation. Your reference is not a member access code.',
                        ),
                        SelectableText(receipt ?? ''),
                      ],
                      const SizedBox(height: 20),
                      preview(),
                    ],
                    if (error != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 16),
                        child: Text(error!, style: const TextStyle(color: Colors.red)),
                      ),
                    const SizedBox(height: 28),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: step == 3 ? brand : orange,
                        foregroundColor: step == 3 ? brandText : Colors.white,
                        disabledBackgroundColor: const Color(0xFFE7E8EC),
                        disabledForegroundColor: Colors.white,
                        minimumSize: const Size.fromHeight(58),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                      ),
                      onPressed: step == 3
                          ? (widget.onPreviewEnd ?? () => Navigator.pop(context))
                          : valid && !sending
                          ? next
                          : null,
                      child: sending
                          ? const SizedBox(
                              width: 22,
                              height: 22,
                              child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                            )
                          : Text(
                              step == 3
                                  ? (widget.preview
                                        ? 'Back to User preview ➜'
                                        : 'Return to P2P Fit ➜')
                                  : step == 2
                                  ? (widget.preview
                                        ? 'Finish gym preview ➜'
                                        : 'Submit gym application ➜')
                                  : 'Continue ➜',
                              style: const TextStyle(fontSize: 17, fontWeight: AppFontWeight.title),
                            ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  String hex(Color color) => '#${color.toARGB32().toRadixString(16).substring(2).toUpperCase()}';
  Widget caption(String label, {Color color = muted}) => Text(
    label,
    style: TextStyle(
      color: color,
      fontWeight: AppFontWeight.title,
      fontSize: 12,
      letterSpacing: .7,
    ),
  );
  Widget field(
    String key,
    String label,
    String hint, {
    bool optional = false,
    ValueChanged<String>? onChanged,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 18),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        caption(label),
        const SizedBox(height: 10),
        TextFormField(
          key: ValueKey(key),
          controller: fields[key],
          enabled: !sending && receipt == null,
          keyboardType: key == 'workEmail'
              ? TextInputType.emailAddress
              : key == 'phone'
              ? TextInputType.phone
              : key == 'website' || key == 'logoUrl'
              ? TextInputType.url
              : TextInputType.text,
          inputFormatters: key == 'shortCode'
              ? [
                  FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9]')),
                  LengthLimitingTextInputFormatter(5),
                  TextInputFormatter.withFunction(
                    (oldValue, newValue) => newValue.copyWith(text: newValue.text.toUpperCase()),
                  ),
                ]
              : null,
          textCapitalization: key == 'shortCode'
              ? TextCapitalization.characters
              : TextCapitalization.none,
          onChanged: onChanged ?? (_) => setState(() {}),
          validator: (value) {
            final text = value?.trim() ?? '';
            if (text.isEmpty) return optional ? null : 'Required';
            if (key == 'workEmail' && !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(text))
              return 'Enter a valid email';
            if (key == 'phone' && text.replaceAll(RegExp(r'\D'), '').length < 7)
              return 'Enter a valid phone number';
            if (key == 'logoUrl') {
              final uri = Uri.tryParse(text);
              if (uri == null ||
                  uri.scheme != 'https' ||
                  uri.host.isEmpty ||
                  uri.host.contains(' ') ||
                  uri.userInfo.isNotEmpty) {
                return 'Enter an HTTPS logo URL';
              }
            }
            if (key == 'website') {
              final uri = Uri.tryParse(text.contains('://') ? text : 'https://$text');
              if (uri == null ||
                  !['https', 'http'].contains(uri.scheme) ||
                  !uri.host.contains('.') ||
                  uri.host.contains(' ') ||
                  uri.userInfo.isNotEmpty)
                return 'Enter a valid website';
            }
            if (key == 'shortCode' && !RegExp(r'^[A-Za-z0-9]{2,5}$').hasMatch(text))
              return 'Use 2–5 letters or numbers';
            return null;
          },
          decoration: InputDecoration(
            hintText: hint,
            filled: true,
            fillColor: Colors.white,
            contentPadding: const EdgeInsets.all(18),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(18),
              borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
            ),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(18)),
          ),
        ),
      ],
    ),
  );
  Widget colorField(TextEditingController controller, String label) => TextFormField(
    key: ValueKey(label),
    controller: controller,
    onChanged: (_) => setState(() => colorManuallyEdited = true),
    validator: (value) => parseColor(value ?? '') == null ? 'Use #RRGGBB' : null,
    decoration: InputDecoration(
      labelText: label,
      prefixIcon: Padding(
        padding: const EdgeInsets.all(12),
        child: CircleAvatar(
          backgroundColor: parseColor(controller.text) ?? Colors.grey,
          radius: 12,
        ),
      ),
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
      ),
    ),
  );
  Widget choice(
    String label,
    String? value,
    List<String> items,
    ValueChanged<String> update, {
    List<String>? names,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 16),
    child: DropdownButtonFormField<String>(
      key: ValueKey('$label-$value'),
      initialValue: value,
      isExpanded: true,
      decoration: InputDecoration(
        labelText: label,
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(16)),
      ),
      items: [
        for (var i = 0; i < items.length; i++)
          DropdownMenuItem(
            value: items[i],
            child: Text(names?[i] ?? items[i], overflow: TextOverflow.ellipsis),
          ),
      ],
      onChanged: sending
          ? null
          : (v) {
              if (v != null) setState(() => update(v));
            },
    ),
  );

  Widget demoAccess() => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(18),
      border: Border.all(color: previewTheme.borderTint),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        caption('DEMO MEMBER CODE'),
        Row(
          children: [
            Expanded(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text(
                  demoCode!,
                  style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w600),
                ),
              ),
            ),
            IconButton(
              tooltip: 'Copy demo code',
              icon: Icon(Icons.copy_outlined, color: brand),
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: demoCode!));
                if (mounted)
                  ScaffoldMessenger.of(
                    context,
                  ).showSnackBar(const SnackBar(content: Text('Demo code copied')));
              },
            ),
          ],
        ),
        const Text(
          'Preview only. Members choose this gym and enter the shared code once for a free month. This demo does not activate online access.',
        ),
        const SizedBox(height: 18),
        if (demoExpiry == null) ...[
          TextField(
            controller: memberInput,
            textCapitalization: TextCapitalization.characters,
            decoration: InputDecoration(
              labelText: 'Try the member code',
              errorText: codeError,
              border: const OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton(onPressed: tryMemberCode, child: const Text('Preview free month')),
        ] else
          Text(
            'Demo access until ${MaterialLocalizations.of(context).formatMediumDate(demoExpiry!)}',
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
      ],
    ),
  );

  Widget logoPicker() => InkWell(
    onTap: uploadingLogo || sending ? null : pickLogo,
    borderRadius: BorderRadius.circular(20),
    child: Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: brand.withValues(alpha: .25)),
      ),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: Container(
              width: 76,
              height: 76,
              color: brand.withValues(alpha: .08),
              child: selectedLogo != null
                  ? Image.file(File(selectedLogo!.path), fit: BoxFit.contain)
                  : logoPreviewSource.isNotEmpty
                  ? TenantImage(logoPreviewSource, fit: BoxFit.contain)
                  : Icon(Icons.add_photo_alternate_outlined, color: brand, size: 34),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  selectedLogo == null && logoPreviewSource.isEmpty ? 'Add Your Logo' : 'Gym Logo',
                  style: const TextStyle(color: ink, fontSize: 17, fontWeight: AppFontWeight.title),
                ),
                const SizedBox(height: 5),
                Text(
                  uploadingLogo
                      ? (widget.preview ? 'Preparing…' : 'Uploading…')
                      : 'JPG, PNG, or WebP. Tap to choose or replace.',
                  style: const TextStyle(color: muted, fontSize: 13),
                ),
              ],
            ),
          ),
          if (uploadingLogo)
            const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2))
          else
            const Icon(Icons.chevron_right, color: muted),
        ],
      ),
    ),
  );

  Widget preview() => Container(
    key: const ValueKey('brandPreview'),
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(22),
      border: Border.all(color: previewTheme.borderTint),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        caption('MEMBER APP PREVIEW', color: soft),
        const SizedBox(height: 10),
        ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: Column(
            children: [
              Container(
                color: previewTheme.surfaceTint,
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 24,
                      backgroundColor: Colors.white,
                      child: ClipOval(
                        child: selectedLogo != null
                            ? Image.file(
                                File(selectedLogo!.path),
                                width: 48,
                                height: 48,
                                fit: BoxFit.contain,
                              )
                            : logoPreviewSource.isNotEmpty
                            ? TenantImage(
                                logoPreviewSource,
                                width: 48,
                                height: 48,
                                fit: BoxFit.contain,
                              )
                            : Padding(
                                padding: const EdgeInsets.all(6),
                                child: FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(
                                    text('shortCode').toUpperCase(),
                                    maxLines: 1,
                                    style: TextStyle(
                                      color: ink,
                                      fontSize: 11,
                                      fontWeight: AppFontWeight.title,
                                    ),
                                  ),
                                ),
                              ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        text('gymName').isEmpty ? 'Your Gym' : text('gymName'),
                        style: TextStyle(color: ink, fontWeight: AppFontWeight.title),
                      ),
                    ),
                    Icon(Icons.notifications_none, color: ink),
                  ],
                ),
              ),
              Container(
                color: const Color(0xFFF8F9FA),
                padding: const EdgeInsets.all(14),
                child: Column(
                  children: [
                    Container(
                      height: 10,
                      decoration: BoxDecoration(
                        color: brand.withValues(alpha: .2),
                        borderRadius: BorderRadius.circular(6),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: Container(
                        width: 150,
                        height: 8,
                        color: parseColor(secondary.text)?.withValues(alpha: .15) ?? Colors.grey,
                      ),
                    ),
                    const SizedBox(height: 14),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        gradient: previewTheme.ctaGradient,
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        'Find My Workout ➜',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: previewTheme.textOnGradient,
                          fontWeight: AppFontWeight.section,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(10),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: ['Home', 'Gyms', 'Community', 'Trainer']
                      .map(
                        (label) => Column(
                          children: [
                            Icon(
                              Icons.circle,
                              size: 13,
                              color: label == 'Home' ? brand : const Color(0xFFD2D6DF),
                            ),
                            const SizedBox(height: 4),
                            Text(label, style: const TextStyle(color: soft, fontSize: 8)),
                          ],
                        ),
                      )
                      .toList(),
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}
