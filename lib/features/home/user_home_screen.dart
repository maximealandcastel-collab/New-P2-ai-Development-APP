import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/core/utils/helpers/prefs_helper.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:pler_to_pler_app/core/constants/enterprise_flags.dart';
import 'package:pler_to_pler_app/features/gyms/data/models/legacy_kmf_configuration.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';
import 'package:pler_to_pler_app/features/gyms/data/models/tenant_configuration.dart';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'widgets/home_gym_brand.dart';
import 'widgets/member_home_avatar.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/utils/constants/image_path.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/features/gyms/data/models/enterprise_gym_model.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/gym_brand_logo.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/data/models/nav_item_model.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/controller/bottom_nav_bar_controller.dart';
import 'package:pler_to_pler_app/features/user/achievements/presentation/achievements_screen.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/user/connect_device/presentation/controllers/device_pairing_controller.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/services/device_service.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/services/apple_watch_service.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/constants/supported_watch_type.dart';
import 'package:pler_to_pler_app/features/user/connect_device/data/models/device_metrics_model.dart';
import 'widgets/feature_cards_row.dart';
import 'package:pler_to_pler_app/features/user/workout_find/presentation/workout_find_screen.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';
import 'package:pler_to_pler_app/services/network/api_client.dart';
import 'package:pler_to_pler_app/widgets/app_bar.dart';

// ─────────────────────────────────────────────────────────────────────────────
// User Home — matches design:
// greeting bar → Daily workout progress (week strip) → Gyms near you →
// Generate Workout Split banner → Rate My Peel → Today's overview
// ─────────────────────────────────────────────────────────────────────────────

class UserHomeScreen extends StatefulWidget {
  const UserHomeScreen({super.key});

  @override
  State<UserHomeScreen> createState() => _UserHomeScreenState();
}

class _UserHomeScreenState extends State<UserHomeScreen> {
  final _summary = ValueNotifier(const _TodaySummary());
  final _calendarKey = GlobalKey<_DailyWorkoutCalendarState>();
  final _watchKey = GlobalKey<_HomeWatchDataState>();
  Worker? _tabActivationWorker;

  @override
  void initState() {
    super.initState();
    // Bug 2 — Stale bottom modules (Enterprise Demo user side):
    // IndexedStack intentionally preserves each module, so returning to Home
    // does not rerun initState. Refresh live Home data when this tab becomes
    // active instead of rebuilding or forcibly reloading the entire shell.
    _tabActivationWorker = ever<int>(
      BottomNavBarController.to.tabChangedSignal,
      (_) {
        final controller = BottomNavBarController.to;
        final homeIndex = controller.indexOfTab(NavItemId.home);
        if (homeIndex >= 0 && controller.selectedIndex == homeIndex) {
          _refreshHome();
        }
      },
    );
  }

  @override
  void dispose() {
    _tabActivationWorker?.dispose();
    _summary.dispose();
    super.dispose();
  }

  Future<void> _refreshHome() async {
    await Future.wait([
      ProfileController.to.refresh(),
      _calendarKey.currentState?.refresh() ?? Future<void>.value(),
      _watchKey.currentState?.refresh() ?? Future<void>.value(),
    ]);
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder(
      valueListenable: EnterpriseService.instance.active,
      builder: (context, _, __) {
        final tenant = TenantBrandService.to;
        return Scaffold(
          backgroundColor: tenant.scaffoldBackground,
          body: SafeArea(
            child: RefreshIndicator(
              color: tenant.primaryColor,
              onRefresh: _refreshHome,
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(
                  parent: BouncingScrollPhysics(),
                ),
                child: CustomPaint(
                  painter: _DashboardWaves(tenant.primaryColor),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const FeedAppBar(leadingAvatar: MemberHomeAvatar()),
                      const HomeGymBrand(),
                      Padding(
                        padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 0),
                        child: Row(
                          children: [
                            const Expanded(child: _AchievementsPill()),
                            SizedBox(width: 8.w),
                            Expanded(
                              child: _ConnectWatchPill(onReturn: _refreshHome),
                            ),
                          ],
                        ),
                      ),
                      SizedBox(height: 8.h),
                      ValueListenableBuilder(
                        valueListenable: EnterpriseService.instance.active,
                        builder: (context, _, __) {
                          final id =
                              TenantBrandService.to.activeBrand?.tenantId;
                          return _CalendarMode(
                            key: ValueKey(id),
                            gymId: id,
                            child: _DailyWorkoutCalendar(
                              key: _calendarKey,
                              onSummary: (value) => _summary.value = value,
                            ),
                          );
                        },
                      ),
                      _HomeWatchData(key: _watchKey),
                      SizedBox(height: 16.h),
                      const _GymsCard(),
                      SizedBox(height: 16.h),
                      _GenerateWorkoutBanner(onWorkoutChanged: _refreshHome),
                      SizedBox(height: 16.h),
                      const FeatureCardsRow(),
                      SizedBox(height: 16.h),
                      ValueListenableBuilder<_TodaySummary>(
                        valueListenable: _summary,
                        builder: (_, summary, __) =>
                            _TodaysOverviewCard(summary, tenant.primaryColor),
                      ),
                      SizedBox(height: 24.h),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _AchievementsPill extends StatelessWidget {
  const _AchievementsPill();

  static const _gold = Color(0xFFD2A23A);
  static const _goldSoft = Color(0xFFFFF4D9);
  static const _ink = Color(0xFF171717);

  @override
  Widget build(BuildContext context) {
    final gym = TenantBrandService.to.activeBrand;
    final accent = gym?.primaryColor ?? _gold;
    return Padding(
      padding: EdgeInsets.zero,
      child: Align(
        alignment: Alignment.centerLeft,
        child: Semantics(
          button: true,
          label: 'Open your achievements',
          child: Material(
            color: Colors.transparent,
            child: Ink(
              decoration: BoxDecoration(
                color: _goldSoft,
                gradient: gym == null ? null : LinearGradient(colors: [
                  Color.lerp(Colors.black, accent, .12)!,
                  Color.lerp(Colors.black, accent, .38)!,
                ]),
                boxShadow: gym == null ? null : [BoxShadow(color: accent.withOpacity(.2),blurRadius:14,offset:const Offset(0,5))],
                borderRadius: BorderRadius.circular(18.r),
                border: Border.all(color: accent.withOpacity(0.18)),
              ),
              child: InkWell(
                borderRadius: BorderRadius.circular(18.r),
                splashColor: accent.withOpacity(0.12),
                highlightColor: accent.withOpacity(0.06),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => const AchievementsScreen(),
                  ),
                ),
                child: Padding(
                  padding:
                      EdgeInsets.symmetric(horizontal: 12.w, vertical: gym == null ? 8.h : 11.h),
                  child: Row(
                    mainAxisSize: gym == null ? MainAxisSize.min : MainAxisSize.max, mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Icon(
                        Icons.emoji_events_rounded,
                        color: gym == null ? _gold : Color.lerp(accent,Colors.white,.45),
                        size: 16.sp,
                      ),
                      SizedBox(width: 6.w),
                      Flexible(child: Text(
                        'Achievements',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: gym == null ? _ink : Colors.white,
                          fontSize: 11.sp,
                          fontWeight: FontWeight.w600,
                        ),
                      )),
                      SizedBox(width: 8.w),
                      Container(
                        width: 21.w,
                        height: 21.w,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: Colors.white.withOpacity(gym == null ? .85 : .13),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          gym == null ? Icons.workspace_premium_rounded : Icons.chevron_right_rounded,
                          color: gym == null ? _gold : Color.lerp(accent,Colors.white,.45),
                          size: 14.sp,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Shortcuts into the same device flow exposed in Settings. Connection state
/// comes from the paired-device controller, never from a decorative mockup.
class _ConnectWatchPill extends StatelessWidget {
  const _ConnectWatchPill({required this.onReturn});

  final Future<void> Function() onReturn;

  @override
  Widget build(BuildContext context) {
    final controller = DevicePairingController.to;
    final accent = Theme.of(context).colorScheme.primary;
    return Obx(() {
      final connected = controller.pairedDevices.any((device) => device.isConnected);
      return Semantics(
        button: true,
        label: connected ? 'Manage connected watch' : 'Connect a watch and sync data',
        child: Material(
          color: Colors.white,
          elevation: TenantBrandService.to.isWhiteLabeled ? 5 : 0,
          shadowColor: Colors.black26,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18.r),
            side: BorderSide(color: accent.withOpacity(0.28)),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(18.r),
            onTap: () async {
              await Get.toNamed(connected
                  ? AppRoute.manageDevicesScreen
                  : AppRoute.addDeviceScreen);
              await onReturn();
            },
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 6.h),
              child: Row(children: [
                Container(
                  width: 32.r,
                  height: 32.r,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: accent.withOpacity(0.09),
                    borderRadius: BorderRadius.circular(11.r),
                  ),
                  child: Icon(Icons.watch_outlined, color: accent, size: 19.r),
                ),
                SizedBox(width: 7.w),
                Expanded(child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(connected ? 'Watch connected' : 'Connect Watch',
                      maxLines: 1, overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 11.sp, fontWeight: FontWeight.w600,
                        color: const Color(0xFF171717))),
                    Text(connected ? 'View data' : 'Sync data',
                      maxLines: 1, overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 10.sp, color: const Color(0xFF777777))),
                  ],
                )),
                Icon(Icons.chevron_right_rounded, color: accent, size: 18.r),
              ]),
            ),
          ),
        ),
      );
    });
  }
}

/// Displays only metrics that were returned for an actual connected device.
/// Workout progress remains sourced from the workout endpoint independently.
class _HomeWatchData extends StatefulWidget {
  const _HomeWatchData({super.key});

  @override
  State<_HomeWatchData> createState() => _HomeWatchDataState();
}

class _HomeWatchDataState extends State<_HomeWatchData> {
  DeviceMetricsModel? _metrics;
  String? _deviceId;
  bool _loading = false;
  bool _reloadRequested = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => refresh());
  }

  Future<void> refresh() async {
    if (!mounted) return;
    if (_loading) {
      _reloadRequested = true;
      return;
    }
    _loading = true;
    try {
      do {
        _reloadRequested = false;
        await _fetchWatchData();
      } while (_reloadRequested && mounted);
    } finally {
      _loading = false;
    }
  }

  Future<void> _fetchWatchData() async {
    try {
      final controller = DevicePairingController.to;
      await controller.fetchPairedDevices();
      final connected = controller.pairedDevices.where((device) => device.isConnected);
      if (connected.isEmpty) {
        if (mounted) setState(() { _deviceId = null; _metrics = null; });
        return;
      }
      final device = connected.first;
      if (mounted && _deviceId != device.id) {
        setState(() { _deviceId = device.id; _metrics = null; });
      }
      final service = Get.find<DeviceService>();
      if (SupportedWatchType.isAppleWatchType(device.deviceType)) {
        try {
          final health = Get.find<AppleWatchService>();
          // Refresh previously authorized Apple Health readings without asking
          // for a new permission while the user is just visiting Home.
          if (health.isAvailable && await health.hasPermissions()) {
            final today = await health.fetchTodayMetrics();
            await service.postDeviceMetrics(device.id, today.toJson());
          }
        } catch (_) {
          // Saved backend readings can still be shown if Health is unavailable.
        }
      }
      final raw = await service.syncDeviceMetrics(device.id);
      if (mounted) setState(() => _metrics = DeviceMetricsModel.fromResponse(raw));
    } catch (_) {
      // Do not present stale data as current if the connection or read fails.
      if (mounted) setState(() => _metrics = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final metrics = _metrics;
    if (_deviceId == null || metrics == null || metrics.isEmpty) {
      return const SizedBox.shrink();
    }
    final accent = Theme.of(context).colorScheme.primary;
    final readings = <String>[
      if (metrics.steps > 0) '${metrics.steps} steps',
      if (metrics.heartRate != null) '${metrics.heartRate!.round()} bpm',
      if (metrics.activeMinutes != null) '${metrics.activeMinutes} active min',
      if (metrics.calories != null) '${metrics.calories} active cal',
    ];
    if (readings.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 0),
      child: Container(
        width: double.infinity,
        padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 10.h),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16.r),
          border: Border.all(color: accent.withValues(alpha: .72), width: 1.2),
          boxShadow: [
            BoxShadow(
              color: accent.withValues(alpha: .16),
              blurRadius: 16,
              offset: const Offset(0, 5),
            ),
          ],
        ),
        child: Row(children: [
          Icon(Icons.watch_outlined, color: accent, size: 19.r),
          SizedBox(width: 9.w),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Watch activity', style: TextStyle(fontSize: 11.sp,
              fontWeight: FontWeight.w600, color: const Color(0xFF171717))),
            Text(readings.join('  ·  '), maxLines: 2, overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 10.sp, color: const Color(0xFF777777))),
          ])),
        ]),
      ),
    );
  }
}

// ─── Daily workout progress calendar ─────────────────────────────────────────

class _CalendarMode extends StatefulWidget {
  const _CalendarMode({super.key,required this.gymId,required this.child});
  final String? gymId;
  final Widget child;
  @override
  State<_CalendarMode> createState()=>_CalendarModeState();
}
class _CalendarModeState extends State<_CalendarMode> {
  bool dark=false, changed=false;
  String get storageKey=>'calendar.dark.v1.${widget.gymId}';
  @override
  void initState(){
    super.initState();
    if(widget.gymId!=null) restore();
  }
  Future<void> restore() async {
    try {
      final saved=await PrefsHelper.getBool(storageKey);
      if(mounted && !changed) setState(()=>dark=saved);
    } catch (_) { /* Keep light mode if device storage is unavailable. */ }
  }
  Future<void> toggle() async {
    setState(() {changed=true; dark=!dark;});
    try {await PrefsHelper.setBool(storageKey,dark);} catch (_) {
      if(mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Calendar preference could not be saved.')));
    }
  }
  @override
  Widget build(BuildContext context)=>_CalendarPalette(dark:dark,toggle:widget.gymId==null?null:toggle, child:widget.child);
}
class _CalendarPalette extends InheritedWidget {
  const _CalendarPalette({required this.dark, required this.toggle, required super.child});
  final bool dark;
  final VoidCallback? toggle;
  static _CalendarPalette of(BuildContext context)=>context.dependOnInheritedWidgetOfExactType<_CalendarPalette>()!;
  @override
  bool updateShouldNotify(_CalendarPalette old)=>dark!=old.dark || toggle!=old.toggle;
  Color get accent {
    final color=TenantBrandService.to.primaryColor;
    if(!TenantBrandService.to.isWhiteLabeled) return color;
    final hue=HSLColor.fromColor(color);
    return hue.withLightness(dark ? .68 : .30).toColor();
  }
}
class _DailyWorkoutCalendar extends StatefulWidget {
  const _DailyWorkoutCalendar({super.key, required this.onSummary});
  final ValueChanged<_TodaySummary> onSummary;

  @override
  State<_DailyWorkoutCalendar> createState() => _DailyWorkoutCalendarState();
}

class _DailyWorkoutCalendarState extends State<_DailyWorkoutCalendar> {
  late DateTime _weekStart;
  late DateTime _selectedDate;
  Map<String, _WorkoutDayProgress> _progressByDate =
      const <String, _WorkoutDayProgress>{};
  bool _isLoading = false;
  bool _reloadRequested = false;

  @override
  void initState() {
    super.initState();
    final today = _dateOnly(DateTime.now());
    _weekStart = _mondayOf(today);
    _selectedDate = today;
    _loadWorkouts();
  }

  static DateTime _dateOnly(DateTime date) {
    return DateTime(date.year, date.month, date.day);
  }

  static DateTime _mondayOf(DateTime date) {
    final cleanDate = _dateOnly(date);
    return _offsetDate(cleanDate, DateTime.monday - cleanDate.weekday);
  }

  static DateTime _offsetDate(DateTime date, int days) =>
      DateTime(date.year, date.month, date.day + days);

  static bool _isSameDate(DateTime first, DateTime second) {
    return first.year == second.year &&
        first.month == second.month &&
        first.day == second.day;
  }

  static const _months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  String _monthName(DateTime date) => _months[date.month - 1];

  String _weekLabel() {
    final weekEnd = _offsetDate(_weekStart, 6);
    if (_weekStart.year == weekEnd.year && _weekStart.month == weekEnd.month) {
      return '${_monthName(_weekStart)} ${_weekStart.day}–${weekEnd.day}, ${weekEnd.year}';
    }
    if (_weekStart.year == weekEnd.year) {
      return '${_monthName(_weekStart)} ${_weekStart.day} – '
          '${_monthName(weekEnd)} ${weekEnd.day}, ${weekEnd.year}';
    }
    return '${_monthName(_weekStart)} ${_weekStart.day}, ${_weekStart.year} – '
        '${_monthName(weekEnd)} ${weekEnd.day}, ${weekEnd.year}';
  }

  void _changeWeek(int amount) {
    setState(() {
      _weekStart = _offsetDate(_weekStart, amount * 7);
      final selectedWeekday = _selectedDate.weekday - DateTime.monday;
      _selectedDate = _offsetDate(_weekStart, selectedWeekday);
    });
  }

  void _goToToday() {
    final today = _dateOnly(DateTime.now());
    setState(() {
      _weekStart = _mondayOf(today);
      _selectedDate = today;
    });
  }

  static String _dateKey(DateTime date) =>
      '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';

  Future<void> refresh() async {
    _goToToday();
    await _loadWorkouts();
  }

  Future<void> _loadWorkouts() async {
    if (_isLoading) {
      _reloadRequested = true;
      while (_isLoading && mounted) {
        await Future<void>.delayed(const Duration(milliseconds: 25));
      }
      return;
    }
    _isLoading = true;
    try {
      do {
        _reloadRequested = false;
        await _fetchWorkouts();
      } while (_reloadRequested && mounted);
    } finally {
      _isLoading = false;
    }
  }

  Future<void> _fetchWorkouts() async {
      final response = await ApiClient.getData(ApiUrls.workoutList);
      if (!mounted || response.statusCode != 200 || response.body is! Map) {
        return;
      }
      final rawWorkouts = (response.body as Map)['data'];
      if (rawWorkouts is! List) return;

      final today = _dateKey(DateTime.now());
      final workouts = <Map>[];
      final progress = <String, _WorkoutDayProgress>{};
      for (final rawWorkout in rawWorkouts.whereType<Map>()) {
        final rawDate = '${rawWorkout['date']}';
        final dateMatch =
            RegExp(r'^\d{4}-\d{2}-\d{2}').firstMatch(rawDate);
        if (dateMatch == null) continue;
        final key = dateMatch.group(0)!;
        if (key == today) workouts.add(rawWorkout);
        final plan = rawWorkout['aiPlan'];
        if (plan is! Map) continue;

        var total = 0;
        var completed = 0;
        for (final section in const ['mainWork', 'accessories', 'finisher']) {
          final exercises = plan[section];
          if (exercises is! List) continue;
          total += exercises.length;
          completed += exercises
              .whereType<Map>()
              .where((exercise) => exercise['isCompleted'] == true)
              .length;
        }
        if (total == 0) continue;

        final existing = progress[key];
        progress[key] = _WorkoutDayProgress(
          completed: (existing?.completed ?? 0) + completed,
          total: (existing?.total ?? 0) + total,
        );
      }
      widget.onSummary(_TodaySummary.fromWorkouts(workouts, progress[today]));
      setState(() => _progressByDate = progress);
  }

  _WorkoutDayProgress _progressFor(DateTime date) {
    return _progressByDate[_dateKey(date)] ??
        const _WorkoutDayProgress(completed: 0, total: 0);
  }

  @override
  Widget build(BuildContext context) {
    final today = _dateOnly(DateTime.now());
    final palette = _CalendarPalette.of(context);
    final dark = palette.dark;
    final _accent = palette.accent;
    final _ink = dark ? Colors.white : const Color(0xff171717);
    final _muted = dark ? Colors.white70 : const Color(0xff64656a);
    final _line = dark ? Colors.white12 : const Color(0xffe9e9e9);
    final _surface = dark ? Colors.white.withOpacity(.055) : const Color(0xfffafafa);
    final selectedProgress = _progressFor(_selectedDate);
    final isTodaySelected = _isSameDate(_selectedDate, today);

    return Container(
      margin: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 0),
      padding: EdgeInsets.fromLTRB(14.w, 18.h, 14.w, 16.h),
      decoration: BoxDecoration(
        color: Colors.white,
        gradient: dark ? RadialGradient(center:const Alignment(1.1,1.5),radius:1.35,colors:[
          Color.lerp(const Color(0xff071015),_accent,.42)!,
          Color.lerp(const Color(0xff050b10),_accent,.065)!,
          Color.lerp(const Color(0xff050b10),_accent,.11)!,
        ],stops:const [0,.56,1]) : null,
        borderRadius: BorderRadius.circular(24.r),
        border: Border.all(
          color: dark
              ? _accent.withValues(alpha: .42)
              : _accent.withValues(alpha: .82),
          width: 1.3,
        ),
        boxShadow: [
          BoxShadow(
            color: _accent.withValues(alpha: dark ? .20 : .18),
            blurRadius: 22,
            spreadRadius: 1,
            offset: const Offset(0, 6),
          ),
          BoxShadow(
            color: Colors.black.withOpacity(dark ? .18 : .04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Daily Workout Progress',
                      style: TextStyle(
                        fontSize: 18.sp,
                        height: 1.15,
                        fontWeight: FontWeight.w600,
                        color: _ink,
                        letterSpacing: -0.25,
                      ),
                    ),
                    SizedBox(height: 5.h),
                    Text(
                      'Track your workouts and progress',
                      style: TextStyle(
                        fontSize: 11.5.sp,
                        height: 1.25,
                        fontWeight: FontWeight.w400,
                        color: _muted,
                      ),
                    ),
                  ],
                ),
              ),
              SizedBox(width: 12.w),
              _CalendarIconButton(
                icon: Icons.chevron_left_rounded,
                label: 'Previous week',
                onTap: () => _changeWeek(-1),
              ),
              SizedBox(width: 6.w),
              _CalendarIconButton(
                icon: Icons.chevron_right_rounded,
                label: 'Next week',
                onTap: () => _changeWeek(1),
              ),
            ],
          ),
          SizedBox(height: 16.h),
          Row(
            children: [
              Expanded(
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    minHeight:
                        MediaQuery.textScalerOf(context).scale(12.sp) * 2.5,
                  ),
                  child: Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: Text(
                      _weekLabel(),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 12.sp,
                        height: 1.25,
                        fontWeight: FontWeight.w600,
                        color: _muted,
                      ),
                    ),
                  ),
                ),
              ),
              if(palette.toggle != null)
                IconButton(tooltip: dark ? 'Use light calendar' : 'Use dark calendar',
                  onPressed: palette.toggle, icon:Icon(dark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,color:_accent,size:20)),
              SizedBox(width: 4.w),
              Semantics(
                button: true,
                label: 'Return to today',
                child: InkWell(
                  onTap: _goToToday,
                  borderRadius: BorderRadius.circular(10.r),
                  child: Container(
                    padding: EdgeInsets.symmetric(
                      horizontal: 12.w,
                      vertical: 8.h,
                    ),
                    decoration: isTodaySelected && P2PAccentPill.appliesToCurrentBrand
                        ? P2PAccentPill.decoration(radius: 10.r)
                        : BoxDecoration(
                      color: isTodaySelected
                          ? dark ? _accent.withOpacity(.14) : TenantBrandService.to.theme.surfaceTint
                          : _surface,
                      borderRadius: BorderRadius.circular(10.r),
                      border: Border.all(
                        color: isTodaySelected
                            ? _accent.withOpacity(0.35)
                            : _line,
                      ),
                    ),
                    child: Text(
                      'Today',
                      style: TextStyle(
                        fontSize: 11.sp,
                        fontWeight: FontWeight.w600,
                        color: isTodaySelected ? (P2PAccentPill.appliesToCurrentBrand ? Colors.white : _accent) : _ink,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: 12.h),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var index = 0; index < 7; index++) ...[
                if (index > 0) SizedBox(width: 4.w),
                Expanded(
                  child: _buildDay(_offsetDate(_weekStart, index), today),
                ),
              ],
            ],
          ),
          SizedBox(height: 14.h),
          Container(
            padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
            decoration: BoxDecoration(
              color: _surface,
              borderRadius: BorderRadius.circular(13.r),
              border: Border.all(color: _line),
            ),
            child: Row(
              children: [
                Container(
                  width: 28.w,
                  height: 28.w,
                  decoration: BoxDecoration(
                    color: _accent.withOpacity(0.11),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    Icons.insights_rounded,
                    size: 15.sp,
                    color: _accent,
                  ),
                ),
                SizedBox(width: 9.w),
                Expanded(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(
                      minHeight:
                          MediaQuery.textScalerOf(context).scale(11.sp) * 2.5,
                    ),
                    child: Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Text(
                        isTodaySelected
                            ? 'Today’s workout progress'
                            : '${_selectedDate.day} ${_monthName(_selectedDate)} progress',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 11.sp,
                          height: 1.25,
                          fontWeight: FontWeight.w500,
                          color: _ink,
                        ),
                      ),
                    ),
                  ),
                ),
                SizedBox(width: 8.w),
                Text(
                  '${selectedProgress.completed}/${selectedProgress.total}',
                  style: TextStyle(
                    fontSize: 13.sp,
                    fontWeight: AppFontWeight.section,
                    color: _ink,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDay(DateTime date, DateTime today) {
    return _CalendarDayCard(
      date: date,
      isToday: _isSameDate(date, today),
      isSelected: _isSameDate(date, _selectedDate),
      progress: _progressFor(date),
      monthName: _monthName(date),
      onTap: () => setState(() => _selectedDate = date),
    );
  }
}

class _CalendarIconButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _CalendarIconButton({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final dark = _CalendarPalette.of(context).dark;
    return Semantics(
      button: true,
      label: label,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(11.r),
        child: Container(
          width: 34.w,
          height: 34.w,
          decoration: BoxDecoration(
            color: dark ? Colors.white10 : const Color(0xFFFAFAFA),
            borderRadius: BorderRadius.circular(11.r),
            border: Border.all(color: dark ? Colors.white12 : const Color(0xFFE9E9E9)),
          ),
          child: Icon(
            icon,
            size: 19.sp,
            color: dark ? Colors.white : const Color(0xFF202020),
          ),
        ),
      ),
    );
  }
}

class _CalendarDayCard extends StatelessWidget {
  final DateTime date;
  final bool isToday;
  final bool isSelected;
  final _WorkoutDayProgress progress;
  final String monthName;
  final VoidCallback onTap;

  const _CalendarDayCard({
    required this.date,
    required this.isToday,
    required this.isSelected,
    required this.progress,
    required this.monthName,
    required this.onTap,
  });



  static const _weekdayLabels = [
    'MON',
    'TUE',
    'WED',
    'THU',
    'FRI',
    'SAT',
    'SUN',
  ];

  @override
  Widget build(BuildContext context) {
    final palette = _CalendarPalette.of(context);
    final dark = palette.dark;
    final _accent = palette.accent;
    final selectedColor = isSelected ? _accent : dark ? Colors.white : const Color(0xFF202020);
    final backgroundColor = dark ? (isSelected ? _accent.withOpacity(.17) : Colors.white.withOpacity(.075)) : isSelected
        ? TenantBrandService.to.theme.surfaceTint
        : Colors.white;
    final extraHeight =
        MediaQuery.textScalerOf(context).scale(46.sp) - 46.sp;

    return Semantics(
      button: true,
      selected: isSelected,
      label:
          '${_weekdayLabels[date.weekday - 1]} ${date.day} $monthName, '
          '${progress.completed} of ${progress.total} exercises complete',
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16.r),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          height: 124.h + extraHeight.clamp(0.0, double.infinity).toDouble(),
          padding: EdgeInsets.fromLTRB(3.w, 10.h, 3.w, 8.h),
          decoration: BoxDecoration(
            color: backgroundColor,
            borderRadius: BorderRadius.circular(16.r),
            border: Border.all(
              color: isSelected ? _accent : dark ? Colors.white12 : const Color(0xFFE9E9E9),
            ),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _CalendarTileLabel(
                _weekdayLabels[date.weekday - 1],
                style: TextStyle(
                  fontSize: 9.2.sp,
                  fontWeight: FontWeight.w500,
                  letterSpacing: 0.25,
                  color: isSelected || isToday
                      ? _accent
                      : dark ? Colors.white : const Color(0xFF7A7A7A),
                ),
              ),
              _CalendarTileLabel(
                '${date.day}',
                style: TextStyle(
                  fontSize: 23.sp,
                  height: 1,
                  fontWeight: AppFontWeight.section,
                  letterSpacing: -0.7,
                  color: selectedColor,
                ),
              ),
              _CalendarTileLabel(
                monthName.substring(0, 3).toUpperCase(),
                style: TextStyle(
                  fontSize: 9.2.sp,
                  fontWeight: FontWeight.w400,
                  color: dark ? Colors.white70 : const Color(0xFF737373),
                ),
              ),
              _ProgressPill(progress: progress, isSelected: isSelected),
            ],
          ),
        ),
      ),
    );
  }
}

class _CalendarTileLabel extends StatelessWidget {
  const _CalendarTileLabel(this.label, {required this.style});

  final String label;
  final TextStyle style;

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      fit: BoxFit.scaleDown,
      child: Text(label, maxLines: 1, style: style),
    );
  }
}

class _ProgressPill extends StatelessWidget {
  final _WorkoutDayProgress progress;
  final bool isSelected;

  const _ProgressPill({
    required this.progress,
    required this.isSelected,
  });

  @override
  Widget build(BuildContext context) {
    final isPerfect = progress.completed == progress.total && progress.total > 0;
    final palette = _CalendarPalette.of(context);
    final statusColor = palette.dark ? (progress.completed==0 ? Colors.white : palette.accent) : progress.statusColor;

    return Container(
      width: double.infinity,
      height: 10.h + MediaQuery.textScalerOf(context).scale(11.sp),
      padding: EdgeInsets.symmetric(horizontal: 2.w, vertical: 3.h),
      decoration: BoxDecoration(
        color: statusColor.withOpacity(isSelected ? 0.14 : 0.09),
        borderRadius: BorderRadius.circular(8.r),
      ),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              isPerfect ? Icons.fitness_center_rounded : Icons.circle,
              size: isPerfect ? 11.sp : 6.sp,
              color: statusColor,
            ),
            SizedBox(width: 3.w),
            Text(
              '${progress.completed}/${progress.total}',
              style: TextStyle(
                fontSize: 8.5.sp,
                fontWeight: FontWeight.w600,
                color: statusColor,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _WorkoutDayProgress {
  final int completed;
  final int total;

  const _WorkoutDayProgress({
    required this.completed,
    required this.total,
  });

  Color get statusColor {
    if (completed >= total && total > 0) return const Color(0xFF38A169);
    if (completed == 0) return const Color(0xFFA3A3A3);
    if (completed < total / 2) return const Color(0xFFF2B531);
    return TenantBrandService.to.primaryColor;
  }
}

// ─── Gyms near you ───────────────────────────────────────────────────────────
class _GymsCard extends StatefulWidget {
  const _GymsCard();
  @override
  State<_GymsCard> createState() => _GymsCardState();
}
class _GymsCardState extends State<_GymsCard> {
  List<EnterpriseGymModel> gyms = [];
  String? error;
  bool loading = true;
  @override
  void initState() { super.initState(); load(); }
  Future<void> load() async {
    setState(() { loading = true; error = null; });
    try {
      final activatedGyms = EnterpriseGymModel.activatedPartners.take(3).toList();
      if (mounted) setState(() => gyms = activatedGyms);
    } catch (_) { if (mounted) setState(() => error = 'Gyms are temporarily unavailable.'); }
    finally { if (mounted) setState(() => loading = false); }
  }

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;

    return Container(
      margin: EdgeInsets.symmetric(horizontal: 16.w),
      padding: EdgeInsets.all(16.w),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20.r),
        border: Border.all(color: accent.withValues(alpha: .82), width: 1.3),
        boxShadow: [
          BoxShadow(
            color: accent.withValues(alpha: .18),
            blurRadius: 20,
            spreadRadius: 1,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (loading) const LinearProgressIndicator(),
          if (error != null) TextButton(onPressed: load, child: Text('$error Retry')),
          if (!loading && error == null && gyms.isEmpty) const Text('No enterprise gyms available yet.'),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Gyms',
                  style: TextStyle(
                       fontSize: 14.sp,
                       fontWeight: FontWeight.w400,
                      color: Colors.black)),
              Semantics(
                button: true,
                label: 'Open nearby gyms',
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () {
                    final controller = BottomNavBarController.to;
                    final gymsIndex = controller.indexOfTab(NavItemId.gyms);
                    if (gymsIndex >= 0) {
                      controller.onChange(gymsIndex);
                    }
                  },
                  child: Padding(
                    padding:
                        EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
                    child: Text('Near Gym',
                        style: TextStyle(
                            fontSize: 13.sp,
                            fontWeight: FontWeight.w400,
                            color: TenantBrandService.to.primaryColor)),
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: 12.h),
          SizedBox(
            height: 155.h,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
               itemCount: gyms.length,
              separatorBuilder: (_, __) => SizedBox(width: 12.w),
              itemBuilder: (context, i) {
                 final gym = gyms[i];
                return SizedBox(
                  width: 142.w,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                       GymStockImage(
                         gym: gym,
                         height: 75.h,
                         width: double.infinity,
                         borderRadius: 12.r,
                       ),
                      SizedBox(height: 5.h),
                       Text(gym.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                               fontSize: 11.5.sp,
                               fontWeight: FontWeight.w400,
                               letterSpacing: 0.05,
                              color: Colors.black)),
                      SizedBox(height: 2.h),
                      Row(
                        children: [
                          Icon(Icons.location_on_outlined,
                              size: 12.sp, color: Colors.black54),
                          SizedBox(width: 2.w),
                          Expanded(
                            child: Text(
                                gym.address.isNotEmpty
                                    ? gym.address
                                    : (gym.distanceLabel.isEmpty
                                        ? gym.city
                                        : gym.distanceLabel),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                     fontSize: 9.sp,
                                     fontWeight: FontWeight.w400,
                                     color: Colors.black45)),
                          ),
                        ],
                      ),
                      SizedBox(height: 4.h),
                       Text(
                         gym.isActivated ? 'Active gym' : 'Coming soon',
                         style: TextStyle(
                           fontSize: 9.5.sp,
                           fontWeight: FontWeight.w400,
                           color: gym.isActivated
                               ? const Color(0xFF2E7D32)
                               : Colors.black38,
                         ),
                       ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

// ─── Generate Workout Split banner ───────────────────────────────────────────
class _GenerateWorkoutBanner extends StatelessWidget {
  final Future<void> Function()? onWorkoutChanged;

  const _GenerateWorkoutBanner({this.onWorkoutChanged});

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    return GestureDetector(
      onTap: () async {
        await Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => const WorkoutFinderFlow()),
        );
        await onWorkoutChanged?.call();
      },
      child: Semantics(
        button: true,
        label: 'Generate workout split',
        child: Container(
        margin: EdgeInsets.symmetric(horizontal: 16.w),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20.r),
          color: Colors.white,
          border: Border.all(color: accent.withValues(alpha: .82), width: 1.3),
          boxShadow: [
            BoxShadow(
              color: accent.withValues(alpha: .18),
              blurRadius: 20,
              spreadRadius: 1,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20.r),
          child: AspectRatio(
            aspectRatio: 1696 / 927,
            child: Image.asset(
              ImagePath.generateWorkoutSplit,
              fit: BoxFit.cover,
              filterQuality: FilterQuality.high,
            ),
          ),
        ),
      ),
      ),
    );
  }
}

class _TodaySummary {
  const _TodaySummary({
    this.progress = 0,
    this.goal = '—',
    this.focus = '—',
    this.intensity = '—',
  });

  final double progress;
  final String goal, focus, intensity;

  factory _TodaySummary.fromWorkouts(
    List<Map> workouts,
    _WorkoutDayProgress? counts,
  ) {
    String values(String field) {
      final items = <String>{};
      for (final workout in workouts) {
        final raw = workout[field];
        for (final item in (raw is List ? raw : [raw]).whereType<String>()) {
          final words = item.trim().replaceAll('_', ' ').split(RegExp(r'\s+'));
          if (words.first.isEmpty) continue;
          items.add(
            words
                .map((word) => word[0].toUpperCase() + word.substring(1))
                .join(' '),
          );
        }
      }
      return items.isEmpty ? '—' : items.join(', ');
    }

    return _TodaySummary(
      progress: counts == null || counts.total == 0
          ? 0
          : counts.completed / counts.total,
      goal: values('goal'),
      focus: values('focusArea'),
      intensity: values('workout_intensity'),
    );
  }
}

class _TodaysOverviewCard extends StatelessWidget {
  const _TodaysOverviewCard(this.summary, this.accent);
  final _TodaySummary summary;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        CustomPaint(
          painter: _DashboardWaves(accent, heading: true),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
            child: Row(
              children: [
                Container(
                  width: 3.5,
                  height: 17,
                  decoration: BoxDecoration(
                    color: accent,
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Today’s Overview',
                    style: TextStyle(
                      color: Color(0xff090c14),
                      fontSize: 19,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -.55,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 14),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: accent, width: 1.5),
            boxShadow: [
              BoxShadow(
                color: accent.withValues(alpha: .22),
                blurRadius: 22,
                spreadRadius: 1,
                offset: const Offset(0, 6),
              ),
              BoxShadow(
                color: accent.withValues(alpha: .08),
                blurRadius: 8,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: LayoutBuilder(
            builder: (context, constraints) {
              final diameter = (constraints.maxWidth * .31)
                  .clamp(78.0, 118.0)
                  .toDouble();
              final clamped = summary.progress.clamp(0.0, 1.0);
              final ring = SizedBox.square(
                dimension: diameter,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: accent.withValues(alpha: .16),
                        blurRadius: 18,
                        spreadRadius: 1,
                        offset: const Offset(0, 7),
                      ),
                    ],
                  ),
                  child: CustomPaint(
                    painter: _OverviewRingPainter(
                      progress: clamped,
                      accent: accent,
                    ),
                    child: Center(
                      child: FractionallySizedBox(
                        widthFactor: .68,
                        heightFactor: .62,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${(clamped * 100).round()}%',
                                style: const TextStyle(
                                  fontSize: 23,
                                  height: 1.1,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xff080b14),
                                ),
                              ),
                              const Text(
                                'Complete',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: Color(0xff71747d),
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
              final details = Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _OverviewRow(
                    accent,
                    Icons.track_changes_rounded,
                    'Goal',
                    summary.goal,
                  ),
                  const SizedBox(height: 12),
                  _OverviewRow(
                    const Color(0xff128fe2),
                    Icons.accessibility_new_rounded,
                    'Focus Area',
                    summary.focus,
                  ),
                  const SizedBox(height: 12),
                  _OverviewRow(
                    const Color(0xff0dbf45),
                    Icons.bolt_rounded,
                    'Intensity',
                    summary.intensity,
                  ),
                ],
              );
              if (constraints.maxWidth < 250 ||
                  MediaQuery.textScalerOf(context).scale(14) > 20) {
                return Column(
                  children: [ring, const SizedBox(height: 14), details],
                );
              }
              return Row(
                children: [
                  ring,
                  const SizedBox(
                    width: 28,
                    height: 124,
                    child: VerticalDivider(
                      thickness: 1,
                      color: Color(0xffd9dbe0),
                    ),
                  ),
                  Expanded(child: details),
                ],
              );
            },
          ),
        ),
      ],
    );
  }
}

class _OverviewRingPainter extends CustomPainter {
  const _OverviewRingPainter({required this.progress, required this.accent});
  final double progress;
  final Color accent;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final strokeWidth = (size.width * .095).clamp(8.0, 11.5);
    final radius = size.width / 2 - strokeWidth / 2 - 2;
    final rect = Rect.fromCircle(center: center, radius: radius);

    canvas.drawCircle(
      center,
      radius + strokeWidth / 2,
      Paint()..color = Colors.white,
    );

    final trackPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xffe1e4ea), Color(0xfff2f4f7)],
      ).createShader(rect)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawCircle(center, radius, trackPaint);

    canvas.drawCircle(
      center,
      radius + strokeWidth / 2 - .5,
      Paint()
        ..color = const Color(0xffd4d8e1).withValues(alpha: .6)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.0,
    );

    final effective = math.max(0.075, progress.clamp(0.0, 1.0));
    final arcPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomRight,
        colors: [
          Color.lerp(accent, const Color(0xffffa94d), .35) ?? accent,
          accent,
        ],
      ).createShader(rect)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;

    canvas.drawArc(
      rect,
      -math.pi / 2,
      2 * math.pi * effective,
      false,
      arcPaint,
    );
  }

  @override
  bool shouldRepaint(_OverviewRingPainter old) =>
      old.progress != progress || old.accent != accent;
}

class _OverviewRow extends StatelessWidget {
  const _OverviewRow(this.color, this.icon, this.label, this.value);
  final Color color;
  final IconData icon;
  final String label, value;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.white, width: 1.2),
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                Color.lerp(Colors.white, color, .09)!,
                Color.lerp(Colors.white, color, .24)!,
              ],
            ),
            boxShadow: [
              BoxShadow(
                color: color.withValues(alpha: .22),
                blurRadius: 8,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Icon(icon, size: 22, color: color),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: const TextStyle(
                  fontSize: 11.5,
                  height: 1.3,
                  color: Color(0xff71747d),
                  fontWeight: FontWeight.w600,
                ),
              ),
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 15,
                  height: 1.22,
                  letterSpacing: -.28,
                  fontWeight: FontWeight.w700,
                  color: Color(0xff090c14),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _DashboardWaves extends CustomPainter {
  const _DashboardWaves(this.accent, {this.heading = false});
  final Color accent;
  final bool heading;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = heading ? size.height : math.min(w * .45, 220.0);

    if (!heading) {
      // Soft continuous warm orange shaded layer across the full dashboard canvas
      final ambientWash = Paint()
        ..shader = LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [
            accent.withValues(alpha: .16),
            accent.withValues(alpha: .06),
            accent.withValues(alpha: .11),
            accent.withValues(alpha: .05),
          ],
          stops: const [0, .28, .68, 1],
        ).createShader(Rect.fromLTWH(0, 0, w, size.height));
      canvas.drawRect(Rect.fromLTWH(0, 0, w, size.height), ambientWash);
    }

    void wave(double y, double opacity, bool mirrored) {
      canvas.save();
      canvas.translate(mirrored ? w : 0, y);
      if (mirrored) canvas.scale(-1, 1);
      for (final back in [true, false]) {
        final path = Path()
          ..moveTo(w * (heading ? .55 : .08), h)
          ..cubicTo(
            w * .74,
            h * .91,
            w * .77,
            h * (back ? -.18 : .28),
            w,
            -h * .08,
          )
          ..lineTo(w, h)
          ..close();
        final paint = Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              accent.withValues(alpha: opacity * (back ? .4 : 1)),
              accent.withValues(alpha: 0),
            ],
            stops: const [0, .92],
          ).createShader(Rect.fromLTWH(0, 0, w, h));
        canvas.drawPath(path, paint);
      }
      canvas.restore();
    }

    if (heading) {
      wave(0, .86, false);
    } else {
      for (var i = 0; i * h * 1.9 < size.height; i++) {
        wave(i * h * 1.9, .24, i.isOdd);
      }
    }
  }

  @override
  bool shouldRepaint(_DashboardWaves old) =>
      old.accent != accent || old.heading != heading;
}
