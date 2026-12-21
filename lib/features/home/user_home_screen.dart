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
  final _calendarKey = GlobalKey<_DailyWorkoutCalendarState>();
  final _watchKey = GlobalKey<_HomeWatchDataState>();
  Worker? _tabActivationWorker;
  double _todayProgress = 0.0;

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
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const FeedAppBar(leadingAvatar: MemberHomeAvatar()),
                const HomeGymBrand(),
                Padding(
                  padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 0),
                  child: Row(children: [
                    const Expanded(child: _AchievementsPill()),
                    SizedBox(width: 8.w),
                    Expanded(child: _ConnectWatchPill(onReturn: _refreshHome)),
                  ]),
                ),
                SizedBox(height: 8.h),
                _DailyWorkoutCalendar(
                  key: _calendarKey,
                  onTodayProgressChanged: (value) {
                    if (mounted && (value - _todayProgress).abs() > 0.001) {
                      setState(() => _todayProgress = value);
                    }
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
                _TodaysOverviewSection(progress: _todayProgress),
                SizedBox(height: 24.h),
              ],
            ),
          ),
        ),
      ),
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
                borderRadius: BorderRadius.circular(18.r),
                border: Border.all(color: _gold.withOpacity(0.18)),
              ),
              child: InkWell(
                borderRadius: BorderRadius.circular(18.r),
                splashColor: _gold.withOpacity(0.12),
                highlightColor: _gold.withOpacity(0.06),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => const AchievementsScreen(),
                  ),
                ),
                child: Padding(
                  padding:
                      EdgeInsets.symmetric(horizontal: 12.w, vertical: 8.h),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.emoji_events_rounded,
                        color: _gold,
                        size: 16.sp,
                      ),
                      SizedBox(width: 6.w),
                      Flexible(child: Text(
                        'Achievements',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: _ink,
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
                          color: Colors.white.withOpacity(0.85),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          Icons.workspace_premium_rounded,
                          color: _gold,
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
          border: Border.all(color: const Color(0xFFE9E9E9)),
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

// ─── Section title ────────────────────────────────────────────────────────────
// ─── Daily workout progress calendar ─────────────────────────────────────────
class _DailyWorkoutCalendar extends StatefulWidget {
  final ValueChanged<double>? onTodayProgressChanged;
  const _DailyWorkoutCalendar({super.key, this.onTodayProgressChanged});

  @override
  State<_DailyWorkoutCalendar> createState() => _DailyWorkoutCalendarState();
}

class _DailyWorkoutCalendarState extends State<_DailyWorkoutCalendar> {
  Color get _accent => TenantBrandService.to.primaryColor;
  static const _surface = Color(0xFFFAFAFA);
  static const _ink = Color(0xFF171717);
  static const _muted = Color(0xFF777777);
  static const _line = Color(0xFFE9E9E9);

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

      final progress = <String, _WorkoutDayProgress>{};
      for (final rawWorkout in rawWorkouts.whereType<Map>()) {
        final rawDate = '${rawWorkout['date']}';
        final dateMatch =
            RegExp(r'^\d{4}-\d{2}-\d{2}').firstMatch(rawDate);
        if (dateMatch == null) continue;
        final key = dateMatch.group(0)!;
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
      if (mounted) {
        setState(() => _progressByDate = progress);
        final todayProgress =
            progress[_dateKey(_dateOnly(DateTime.now()))] ??
                const _WorkoutDayProgress(completed: 0, total: 0);
        final ratio = todayProgress.total > 0
            ? (todayProgress.completed / todayProgress.total).clamp(0.0, 1.0)
            : 0.0;
        widget.onTodayProgressChanged?.call(ratio);
      }
  }

  _WorkoutDayProgress _progressFor(DateTime date) {
    return _progressByDate[_dateKey(date)] ??
        const _WorkoutDayProgress(completed: 0, total: 0);
  }

  @override
  Widget build(BuildContext context) {
    final today = _dateOnly(DateTime.now());
    final selectedProgress = _progressFor(_selectedDate);
    final isTodaySelected = _isSameDate(_selectedDate, today);

    return Container(
      margin: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 0),
      padding: EdgeInsets.fromLTRB(14.w, 18.h, 14.w, 16.h),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24.r),
        border: Border.all(color: _line),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.045),
            blurRadius: 22,
            offset: const Offset(0, 8),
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
                      'Daily workout progress',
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
              SizedBox(width: 8.w),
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
                    decoration: BoxDecoration(
                      color: isTodaySelected
                          ? TenantBrandService.to.theme.surfaceTint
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
                        color: isTodaySelected ? _accent : _ink,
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
              border: Border.all(color: const Color(0xFFF0F0F0)),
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
            color: const Color(0xFFFAFAFA),
            borderRadius: BorderRadius.circular(11.r),
            border: Border.all(color: const Color(0xFFE9E9E9)),
          ),
          child: Icon(
            icon,
            size: 19.sp,
            color: const Color(0xFF202020),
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

  Color get _accent => TenantBrandService.to.primaryColor;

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
    final selectedColor = isSelected ? _accent : const Color(0xFF202020);
    final backgroundColor = isSelected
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
              color: isSelected ? _accent : const Color(0xFFE9E9E9),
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
                      : const Color(0xFF7A7A7A),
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
                  color: const Color(0xFF888888),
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
    final statusColor = progress.statusColor;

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

    return Container(
      margin: EdgeInsets.symmetric(horizontal: 16.w),
      padding: EdgeInsets.all(16.w),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20.r),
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
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.08),
              blurRadius: 14,
              offset: const Offset(0, 4),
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

// ─── Today's overview section & card ──────────────────────────────────────────
class _TodaysOverviewSection extends StatelessWidget {
  final double progress;
  const _TodaysOverviewSection({this.progress = 0.0});

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned(
          top: -6.h,
          right: 0,
          child: IgnorePointer(
            child: CustomPaint(
              size: Size(140.w, 42.h),
              painter: _OverviewHeaderWavePainter(color: accent),
            ),
          ),
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: EdgeInsets.fromLTRB(16.w, 6.h, 16.w, 12.h),
              child: Row(
                children: [
                  Container(
                    width: 4.w,
                    height: 22.h,
                    decoration: BoxDecoration(
                      color: accent,
                      borderRadius: BorderRadius.circular(3.r),
                    ),
                  ),
                  SizedBox(width: 10.w),
                  Text(
                    "Today's Overview",
                    style: TextStyle(
                      fontSize: 18.sp,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF0F172A),
                      letterSpacing: -0.3,
                    ),
                  ),
                ],
              ),
            ),
            _TodaysOverviewCard(progress: progress),
          ],
        ),
      ],
    );
  }
}

class _OverviewHeaderWavePainter extends CustomPainter {
  final Color color;
  const _OverviewHeaderWavePainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final backWave = Path()
      ..moveTo(size.width * 0.12, size.height)
      ..quadraticBezierTo(
        size.width * 0.56,
        size.height * 0.25,
        size.width,
        size.height * 0.18,
      )
      ..lineTo(size.width, size.height)
      ..close();

    final frontWave = Path()
      ..moveTo(size.width * 0.34, size.height)
      ..quadraticBezierTo(
        size.width * 0.72,
        size.height * 0.36,
        size.width,
        0,
      )
      ..lineTo(size.width, size.height)
      ..close();

    final backPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.bottomLeft,
        end: Alignment.topRight,
        colors: [
          color.withOpacity(0.0),
          color.withOpacity(0.18),
        ],
      ).createShader(Rect.fromLTWH(0, 0, size.width, size.height));

    final frontPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.bottomLeft,
        end: Alignment.topRight,
        colors: [
          color.withOpacity(0.04),
          color.withOpacity(0.32),
        ],
      ).createShader(Rect.fromLTWH(0, 0, size.width, size.height));

    canvas.drawPath(backWave, backPaint);
    canvas.drawPath(frontWave, frontPaint);
  }

  @override
  bool shouldRepaint(_OverviewHeaderWavePainter old) => old.color != color;
}

class _TodaysOverviewCard extends StatelessWidget {
  final double progress;
  const _TodaysOverviewCard({this.progress = 0.0});

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    final clamped = progress.clamp(0.0, 1.0);
    final percentText = '${(clamped * 100).round()}%';

    return Container(
      margin: EdgeInsets.symmetric(horizontal: 16.w),
      padding: EdgeInsets.symmetric(horizontal: 18.w, vertical: 20.h),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24.r),
        border: Border.all(color: accent, width: 1.5),
        boxShadow: [
          BoxShadow(
            color: accent.withOpacity(0.18),
            blurRadius: 22,
            spreadRadius: 1,
            offset: const Offset(0, 6),
          ),
          BoxShadow(
            color: accent.withOpacity(0.07),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          // Circular progress ring
          Container(
            width: 108.w,
            height: 108.w,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              boxShadow: [
                BoxShadow(
                  color: accent.withOpacity(0.14),
                  blurRadius: 18,
                  spreadRadius: 1,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: CustomPaint(
              painter: _CircleProgressPainter(
                progress: clamped,
                accentColor: accent,
              ),
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      percentText,
                      style: TextStyle(
                        fontSize: 22.sp,
                        fontWeight: FontWeight.w700,
                        color: const Color(0xFF0F172A),
                        height: 1.05,
                        letterSpacing: -0.5,
                      ),
                    ),
                    SizedBox(height: 2.h),
                    Text(
                      'Complete',
                      style: TextStyle(
                        fontSize: 11.5.sp,
                        fontWeight: FontWeight.w500,
                        color: const Color(0xFF6B7280),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          Container(
            width: 1,
            height: 126.h,
            margin: EdgeInsets.symmetric(horizontal: 14.w),
            color: const Color(0xFFE5E7EB),
          ),
          // Stats
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                _OverviewRow(
                  iconColor: const Color(0xFFEA580C),
                  bgTop: const Color(0xFFFFF3E8),
                  bgBottom: const Color(0xFFFFE5CE),
                  glowColor: const Color(0xFFF97316),
                  icon: Icons.track_changes_rounded,
                  label: 'Goal',
                  value: 'Maintain Physique',
                ),
                SizedBox(height: 14.h),
                _OverviewRow(
                  iconColor: const Color(0xFF0284C7),
                  bgTop: const Color(0xFFEDF6FF),
                  bgBottom: const Color(0xFFD9ECFF),
                  glowColor: const Color(0xFF38BDF8),
                  icon: Icons.accessibility_new_rounded,
                  label: 'Focus Area',
                  value: 'Full Body',
                ),
                SizedBox(height: 14.h),
                _OverviewRow(
                  iconColor: const Color(0xFF16A34A),
                  bgTop: const Color(0xFFEAFAEE),
                  bgBottom: const Color(0xFFD3F5DC),
                  glowColor: const Color(0xFF22C55E),
                  icon: Icons.bolt_rounded,
                  label: 'Intensity',
                  value: 'Medium',
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _OverviewRow extends StatelessWidget {
  final Color iconColor;
  final Color bgTop;
  final Color bgBottom;
  final Color glowColor;
  final IconData icon;
  final String label;
  final String value;
  const _OverviewRow({
    required this.iconColor,
    required this.bgTop,
    required this.bgBottom,
    required this.glowColor,
    required this.icon,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 44.w,
          height: 44.w,
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [bgTop, bgBottom],
            ),
            borderRadius: BorderRadius.circular(13.r),
            border: Border.all(
              color: Colors.white.withOpacity(0.9),
              width: 1.2,
            ),
            boxShadow: [
              BoxShadow(
                color: glowColor.withOpacity(0.18),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Icon(icon, color: iconColor, size: 22.sp),
        ),
        SizedBox(width: 12.w),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: TextStyle(
                  fontSize: 11.5.sp,
                  color: const Color(0xFF6B7280),
                  fontWeight: FontWeight.w500,
                ),
              ),
              SizedBox(height: 1.h),
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 14.5.sp,
                  color: const Color(0xFF0F172A),
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.2,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _CircleProgressPainter extends CustomPainter {
  final double progress;
  final Color accentColor;
  const _CircleProgressPainter({
    required this.progress,
    required this.accentColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    const strokeWidth = 10.0;
    final radius = size.width / 2 - strokeWidth / 2 - 2;
    final rect = Rect.fromCircle(center: center, radius: radius);

    // Inner white fill so the ring sits cleanly above the soft orange drop shadow
    canvas.drawCircle(
      center,
      radius + strokeWidth / 2,
      Paint()..color = Colors.white,
    );

    // Sculpted light-gray track
    final bgPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xFFE3E6EC), Color(0xFFF3F4F6)],
      ).createShader(rect)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawCircle(center, radius, bgPaint);

    // Crisp outer subtle rim
    canvas.drawCircle(
      center,
      radius + strokeWidth / 2 - 0.5,
      Paint()
        ..color = const Color(0xFFD5D9E2).withOpacity(0.55)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.0,
    );

    // Glossy orange arc (shows short rounded indicator cap at 12 o'clock even at 0%)
    final effectiveProgress = math.max(0.075, progress.clamp(0.0, 1.0));
    final fgPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomRight,
        colors: [
          Color.lerp(accentColor, const Color(0xFFFFA94D), 0.35) ?? accentColor,
          accentColor,
        ],
      ).createShader(rect)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;

    canvas.drawArc(
      rect,
      -math.pi / 2,
      2 * math.pi * effectiveProgress,
      false,
      fgPaint,
    );
  }

  @override
  bool shouldRepaint(_CircleProgressPainter old) =>
      old.progress != progress || old.accentColor != accentColor;
}
