import 'package:pler_to_pler_app/features/home/widgets/dashboard_waves.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/core/helpers/toast_message_helper.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/admin/presentation/controllers/admin_dashboard_controller.dart';
import 'package:pler_to_pler_app/features/gyms/data/models/enterprise_gym_model.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/gym_brand_logo.dart';
import 'package:pler_to_pler_app/features/notification/presentation/controllers/notification_controller.dart';
import 'dart:convert';
import 'dart:typed_data';
import 'package:share_plus/share_plus.dart';
import 'package:intl/intl.dart';
import 'package:pler_to_pler_app/widgets/account_summary.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';

const _border = Color(0xffe6e6ea),
    _tPrim = AccountSummary.ink,
    _tSec = AccountSummary.muted;
String _num(int? n) =>
    n == null ? '—' : NumberFormat.decimalPattern('en_US').format(n);

List<(DateTime, int)> signupDays(
  List<DailySignup> rows,
  int days,
  DateTime now,
) {
  final utc = now.toUtc();
  final end = DateTime.utc(utc.year, utc.month, utc.day);
  final counts = {for (final row in rows) row.date: row.count};
  return List.generate(days, (i) {
    final d = end.subtract(Duration(days: days - 1 - i));
    return (d, counts[d.toIso8601String().substring(0, 10)] ?? 0);
  });
}

class AdminDashboardScreen extends StatefulWidget {
  const AdminDashboardScreen({super.key});
  @override
  State<AdminDashboardScreen> createState() => _Dashboard();
}

class _Dashboard extends State<AdminDashboardScreen> {
  late final c = Get.isRegistered<AdminDashboardController>()
      ? AdminDashboardController.to
      : Get.put(AdminDashboardController());
  int days = 7;
  String trainerFilter = 'all', plan = 'All plans';
  late AccountSummary menu;
  Color get brand => menu.brand;
  TextStyle type(double size, [bool bold = false, Color color = _tPrim]) =>
      menu.style(size, bold, color);

  void users(
    String filter,
    String title, {
    String sub = 'all',
    String query = '',
    bool search = false,
  }) {
    Get.toNamed(
      AppRoute.adminUserListScreen,
      arguments: <String, dynamic>{
        'filter': filter,
        'title': title,
        'subFilter': sub,
        'query': query,
        'search': search,
      },
    );
  }

  void trainers([String sub = 'all']) => users('trainer', 'Trainers', sub: sub);
  void sheet(String title, Widget child) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: P2PColors.warmCanvas,
      showDragHandle: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(ctx).bottom),
        child: SafeArea(
          top: false,
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 22),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(title, style: type(20, true)),
                const SizedBox(height: 14),
                child,
              ],
            ),
          ),
        ),
      ),
    );
  }

  void gyms() {
    if (c.onboardedGymsError) c.fetchOnboardedGyms();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => _OnboardedGymsSheet(c: c),
    );
  }

  void withdrawals() {
    c.fetchWithdrawals();
    sheet(
      'Withdrawal Requests',
      Obx(() {
        final pending = c.withdrawals.where((w) => w.isOpen).toList();
        if (c.withdrawalsLoading) return const LinearProgressIndicator();
        if (c.withdrawalsError)
          return TextButton(
            onPressed: c.fetchWithdrawals,
            child: const Text('Unavailable · Retry'),
          );
        if (pending.isEmpty)
          return Text('No open requests', style: type(14));
        return Column(
          children: [for (final w in pending) _WithdrawalCard(w: w, c: c)],
        );
      }),
    );
  }

  void overview() => sheet(
    'Platform Overview',
    Obx(() {
      final m = c.metrics?.overview;
      return menu.panel([
        for (final row in [
          ('All users', 'all', m?.totalUsers),
          ('Verified', 'verified', m?.verifiedUsers),
          (
            'Member accounts',
            'user',
            c.metrics?.roleBreakdown
                .where((r) => r.role == 'user')
                .fold<int>(0, (n, r) => n + r.count),
          ),
          ('New today', 'today', m?.todaySignups),
          ('This week', 'week', m?.weekSignups),
          ('This month', 'month', m?.monthSignups),
          ('Active subscriptions', 'active_subs', m?.activeSubscriptions),
        ])
          menu.line(
            row.$1,
            _num(row.$3),
            Icons.insights_outlined,
            () => users(row.$2, row.$1),
          ),
        menu.line('Refresh', 'Reload dashboard data', Icons.refresh, () {
          Navigator.pop(context);
          c.loadAll();
        }),
      ]);
    }),
  );
  Future<void> share({String? text, String? csv}) async {
    final box = context.findRenderObject() as RenderBox;
    try {
      await SharePlus.instance.share(
        ShareParams(
          text: text,
          sharePositionOrigin: box.localToGlobal(Offset.zero) & box.size,
          files: csv == null
              ? null
              : [
                  XFile.fromData(
                    Uint8List.fromList(utf8.encode(csv)),
                    mimeType: 'text/csv',
                  ),
                ],
          fileNameOverrides: csv == null ? null : ['platform-metrics.csv'],
        ),
      );
    } catch (_) {
      ToastMessageHelper.show('Could not open sharing options.');
    }
  }

  void report() {
    final m = c.metrics;
    if (m == null) {
      sheet(
        'Export Report',
        TextButton(
          onPressed: () {
            Navigator.pop(context);
            c.loadAll();
          },
          child: const Text('Metrics unavailable · Retry'),
        ),
      );
      return;
    }
    final o = m.overview;
    final csv = [
      'Metric,Count',
      'Users,${o.totalUsers}',
      'Verified,${o.verifiedUsers}',
      'Trainers,${trainerCount(m)}',
      'Active subscriptions,${o.activeSubscriptions}',
      'Signups today,${o.todaySignups}',
      'Signups this week,${o.weekSignups}',
      'Signups this month,${o.monthSignups}',
      for (final d in signupDays(m.dailySignups, days, DateTime.now()))
        'Signups ${d.$1.toIso8601String().substring(0, 10)},${d.$2}',
    ].join('\r\n');
    share(csv: csv);
  }

  void announce() {
    var draft = '';
    sheet(
      'Send Announcement',
      Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Choose recipients in the share sheet. This does not send a platform-wide notification.',
            style: type(13),
          ),
          TextField(
            minLines: 3,
            maxLines: 6,
            maxLength: 1000,
            onChanged: (s) => draft = s,
            decoration: const InputDecoration(hintText: 'Write an update'),
          ),
          FilledButton(
            onPressed: () {
              if (draft.trim().isNotEmpty) share(text: draft.trim());
            },
            style: FilledButton.styleFrom(
              backgroundColor: menu.accent,
              foregroundColor: Colors.white,
            ),
            child: const Text('Share announcement'),
          ),
        ],
      ),
    );
  }

  int trainerCount(AdminMetrics m) => m.roleBreakdown
      .where((r) => r.role == 'trainer')
      .fold<int>(0, (n, r) => n + r.count);
  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: EnterpriseService.instance.active,
    builder: (ctx, session, _) {
      menu = AccountSummary.of(ctx);
      return Scaffold(
          backgroundColor: TenantBrandService.to.scaffoldBackground,
          body: CustomPaint(
            painter: DashboardWaves(TenantBrandService.to.primaryColor),
            child: SafeArea(
          child: RefreshIndicator(
            color: brand,
            onRefresh: c.loadAll,
            child: Obx(() {
              final m = c.metrics;
              final scale = MediaQuery.textScalerOf(ctx).scale(1);
              final width = MediaQuery.sizeOf(ctx).width;
              final wide = width >= 375 && scale <= 1.12;
              final roomy = width >= 390 && scale <= 1.05;
              final status = c.metricsLoading
                  ? 'Updating'
                  : c.error.isNotEmpty || m == null
                  ? 'Retry'
                  : 'Live';
              return ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(9, 2, 9, 30),
                children: [
                  Row(
                    children: [
                      button(
                        Icons.menu,
                        'Menu',
                        () => sheet(
                          'Admin menu',
                          menu.panel([
                            menu.line(
                              'Platform Overview',
                              'Users and subscriptions',
                              Icons.insights,
                              overview,
                            ),
                            menu.line(
                              'Gyms Onboarded',
                              'Partner gyms',
                              Icons.apartment,
                              gyms,
                            ),
                            menu.line(
                              'Trainer Management',
                              'Trainer directory',
                              Icons.groups_outlined,
                              () => trainers(),
                            ),
                            menu.line(
                              'Settings',
                              'Account and preferences',
                              Icons.settings_outlined,
                              () => Get.toNamed(AppRoute.settingsScreen),
                            ),
                          ]),
                        ),
                      ),
                      Expanded(
                        child: Text('Admin Dashboard', style: type(16, true)),
                      ),
                      button(
                        Icons.search,
                        'Search users',
                        () => users('all', 'Search users', search: true),
                      ),
                      Badge(
                        backgroundColor: brand,
                        isLabelVisible:
                            Get.isRegistered<NotificationController>() &&
                            NotificationController.to.unreadCount > 0,
                        child: button(
                          Icons.notifications_none,
                          'Notifications',
                          () => Get.toNamed(AppRoute.notificationsScreen),
                        ),
                      ),
                      button(Icons.refresh, 'Refresh dashboard', c.loadAll),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Material(
                    color: _tPrim,
                    clipBehavior: Clip.antiAlias,
                    borderRadius: BorderRadius.circular(13),
                    child: InkWell(
                      onTap: overview,
                      child: CustomPaint(
                        painter: _Mesh(brand),
                        child: Padding(
                          padding: const EdgeInsets.all(13),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Platform Overview',
                                      style: type(16, true, Colors.white),
                                    ),
                                    Text(
                                      'Gyms, users and subscriptions',
                                      style: type(11, false, Colors.white),
                                    ),
                                  ],
                                ),
                              ),
                              InkWell(
                                onTap: c.loadAll,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 9,
                                    vertical: 6,
                                  ),
                                  decoration: BoxDecoration(
                                    border: Border.all(color: brand),
                                    borderRadius: BorderRadius.circular(24),
                                  ),
                                  child: Row(
                                    children: [
                                      if (status == 'Live')
                                        const _LiveDot()
                                      else
                                        const Icon(Icons.circle, size: 7, color: Colors.white),
                                      const SizedBox(width: 5),
                                      Text(
                                        status,
                                        style: type(11, false, Colors.white),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 9),
                  grid(wide ? 4 : 2, [
                    metric(
                      Icons.groups_outlined,
                      'Total Users',
                      m?.overview.totalUsers,
                      'All time',
                      () => users('all', 'All Users'),
                    ),
                    metric(
                      Icons.fitness_center,
                      'Total Trainers',
                      m == null ? null : trainerCount(m),
                      'Directory',
                      () => trainers(),
                    ),
                    metric(
                      Icons.apartment,
                      'Gyms Onboarded',
                      c.onboardedGymsLoading || c.onboardedGymsError
                          ? null
                          : EnterpriseGymModel.activatedPartners
                                .where(
                                  (g) =>
                                      g.tenantId != null &&
                                      c.onboardedGyms.containsKey(g.tenantId),
                                )
                                .length,
                      c.onboardedGymsError ? 'Retry' : 'Partners',
                      gyms,
                    ),
                    metric(
                      Icons.workspace_premium_outlined,
                      'Active Subs',
                      m?.overview.activeSubscriptions,
                      'Current',
                      () => users('active_subs', 'Active Subscribers'),
                    ),
                  ]),
                  const SizedBox(height: 10),
                  grid(wide ? 2 : 1, [signups(m), billing(m)]),
                  const SizedBox(height: 10),
                  frame(
                    Column(
                      children: [
                        heading('Quick Actions', Icons.bolt, null),
                        grid(wide ? 5 : 2, [
                          action(
                            Icons.person_add_alt,
                            'Approve Trainers',
                            () => trainers('pending'),
                          ),
                          action(
                            Icons.payments_outlined,
                            'Withdrawal Requests',
                            withdrawals,
                          ),
                          action(
                            Icons.manage_accounts_outlined,
                            'User Management',
                            () => users('all', 'All Users'),
                          ),
                          action(
                            Icons.campaign_outlined,
                            'Send Announcement',
                            announce,
                          ),
                          action(Icons.bar_chart, 'Export Report', report),
                        ]),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  grid(roomy ? 2 : 1, [activity(m), management(m)]),
                ],
              );
            }),
          ),
        ),
          ),
      );
    },
  );
  Widget button(IconData icon, String title, VoidCallback tap) => IconButton(
    tooltip: title,
    onPressed: tap,
    icon: Icon(icon, size: 21, color: _tPrim),
    constraints: const BoxConstraints.tightFor(width: 38, height: 44),
    padding: EdgeInsets.zero,
    visualDensity: VisualDensity.compact,
  );
  Widget grid(int n, List<Widget> items) => Column(
    children: [
      for (int i = 0; i < items.length; i += n) ...[
        if (i > 0) const SizedBox(height: 7),
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (int j = i; j < i + n && j < items.length; j++) ...[
                if (j > i) const SizedBox(width: 7),
                Expanded(child: items[j]),
              ],
            ],
          ),
        ),
      ],
    ],
  );
  Widget frame(Widget child, {VoidCallback? tap, double pad = 10}) =>
      DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(colors: [_tPrim, brand]),
          borderRadius: BorderRadius.circular(13),
        ),
        child: Padding(
          padding: const EdgeInsets.all(.8),
          child: Material(
            clipBehavior: Clip.antiAlias,
            borderRadius: BorderRadius.circular(12.3),
            color: Colors.white,
            child: InkWell(
              onTap: tap,
              child: Padding(padding: EdgeInsets.all(pad), child: child),
            ),
          ),
        ),
      );
  Widget metric(
    IconData icon,
    String label,
    int? count,
    String note,
    VoidCallback tap,
  ) => frame(
    Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 19, color: brand),
        const SizedBox(height: 5),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(_num(count), style: type(18, true)),
        ),
        Text(label, style: type(11)),
        const Spacer(),
        const SizedBox(height: 5),
        Text(note, style: type(10, false, menu.accent)),
      ],
    ),
    tap: tap,
    pad: 7,
  );
  Widget action(IconData icon, String label, VoidCallback onTap) {
    final narrow = MediaQuery.sizeOf(context).width < 600;
    final short = const {
      'Approve Trainers': 'Approve',
      'Withdrawal Requests': 'Payouts',
      'User Management': 'Users',
      'Send Announcement': 'Notify',
      'Export Report': 'Export',
    };
    return Tooltip(
      message: label,
      child: Material(
        color: Colors.white,
        shape: RoundedRectangleBorder(
          side: BorderSide(color: brand.withValues(alpha: .6)),
          borderRadius: BorderRadius.circular(11),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 2),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: 21, color: brand),
                const SizedBox(height: 5),
                Text(
                  narrow ? short[label]! : label,
                  textAlign: TextAlign.center,
                  style: type(10, true),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget entry(
    String label,
    String detail,
    IconData icon,
    VoidCallback tap, {
    bool count = false,
  }) => InkWell(
    onTap: tap,
    child: Container(
      constraints: const BoxConstraints(minHeight: 47),
      decoration: const BoxDecoration(
        border: Border(top: BorderSide(color: _border, width: .6)),
      ),
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Icon(icon, color: brand, size: 16),
          const SizedBox(width: 5),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: type(11, true)),
                if (!count)
                  Text(
                    detail,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: type(10, false, _tSec),
                  ),
              ],
            ),
          ),
          if (count) Text(detail, style: type(12, true)),
          Icon(Icons.chevron_right, size: 15, color: menu.accent),
        ],
      ),
    ),
  );
  Widget heading(String label, IconData icon, VoidCallback? all) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Row(
      children: [
        Icon(icon, color: brand, size: 17),
        const SizedBox(width: 5),
        Expanded(child: Text(label, style: type(all == null ? 14 : 12, true))),
        if (all != null)
          InkWell(
            onTap: all,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 2),
              child: Text('View All', style: type(10, true, menu.accent)),
            ),
          ),
      ],
    ),
  );
  Widget picker<T>(
    T selected,
    Map<T, String> options,
    ValueChanged<T> change,
  ) => PopupMenuButton<T>(
    initialValue: selected,
    onSelected: change,
    itemBuilder: (_) => [
      for (final entry in options.entries)
        PopupMenuItem(value: entry.key, child: Text(entry.value)),
    ],
    child: Container(
      padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 9),
      decoration: BoxDecoration(
        border: Border.all(color: _border),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(options[selected]!, style: type(11, true)),
          const Icon(Icons.expand_more, size: 15, color: _tPrim),
        ],
      ),
    ),
  );
  Widget comparison(AdminMetrics m, int total) {
    final prior = signupDays(
      m.dailySignups,
      days * 2,
      DateTime.now(),
    ).take(days).fold<int>(0, (n, r) => n + r.$2);
    final change = total - prior;
    return Text(
      prior == 0
          ? 'Previous $days days · 0'
          : '${change > 0 ? "+" : ""}${(100 * change / prior).toStringAsFixed(1)}% vs prior $days days',
      style: type(10, true, change > 0 ? const Color(0xff087641) : _tSec),
    );
  }

  Widget signups(AdminMetrics? m) {
    final values = signupDays(m?.dailySignups ?? [], days, DateTime.now());
    final total = m == null ? null : values.fold<int>(0, (s, r) => s + r.$2);
    void open() => sheet(
      'Signups · Last $days days',
      Container(
        padding: const EdgeInsets.all(8),
        decoration: P2PGlass.reportCard(context, 18),
        child: Column(
          children: [
            menu.line(
              'Today',
              _num(m?.overview.todaySignups),
              Icons.today,
              () => users('today', 'New Today'),
            ),
            if (m != null)
              for (final d in values.reversed)
                ListTile(
                  dense: true,
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12),
                  title: Text(DateFormat('EEE, MMM d', 'en_US').format(d.$1),
                      style: type(14)),
                  trailing: Text(_num(d.$2), style: type(14, true, _tSec)),
                )
            else
              TextButton(
                onPressed: () {
                  Navigator.pop(context);
                  c.loadAll();
                },
                child: const Text('Retry'),
              ),
          ],
        ),
      ),
    );
    return frame(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          heading('Signups', Icons.groups_outlined, null),
          picker(days, const {
            7: 'Last 7 days',
            14: 'Last 14 days',
            28: 'Last 28 days',
          }, (v) => setState(() => days = v)),
          const SizedBox(height: 6),
          Text(_num(total), style: type(21, true)),
          Text('New signups', style: type(11)),
          if (m != null && days <= 14) comparison(m, total!),
          const Spacer(),
          const SizedBox(height: 9),
          if (m != null)
            SizedBox(
              width: double.infinity,
              height: 42,
              child: CustomPaint(
                painter: _Trend(brand, values.map((e) => e.$2).toList()),
              ),
            )
          else
            Text('Data unavailable', style: type(11, false, _tSec)),
        ],
      ),
      tap: open,
    );
  }

  Widget billing(AdminMetrics? m) {
    final rows =
        m?.subscriptionBreakdown
            .where(
              (r) =>
                  ['monthly', 'annual'].contains(r.tier) &&
                  (plan == 'All plans' || plan.toLowerCase() == r.tier),
            )
            .toList() ??
        <SubCount>[];
    void open() => sheet(
      'Revenue',
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Revenue totals are unavailable. These are subscription counts, including expired plans.',
            style: type(13),
          ),
          for (final r in rows)
            ListTile(title: Text(r.tier), trailing: Text(_num(r.count))),
          menu.line(
            'Active subscriptions',
            _num(m?.overview.activeSubscriptions),
            Icons.receipt_long_outlined,
            () => users(
              'active_subs',
              'Active Subscribers',
              sub: plan == 'All plans' ? 'all' : plan.toLowerCase(),
            ),
          ),
        ],
      ),
    );
    return frame(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          heading('Revenue', Icons.payments_outlined, null),
          picker(plan, const {
            'All plans': 'All plans',
            'Monthly': 'Monthly',
            'Annual': 'Annual',
          }, (v) => setState(() => plan = v)),
          const SizedBox(height: 6),
          Text('—', style: type(21, true)),
          Text('Revenue unavailable', style: type(11)),
          const Spacer(),
          const SizedBox(height: 9),
          for (final r in rows) ...[
            Text('${r.tier} · ${_num(r.count)}', style: type(10, false, _tSec)),
            const SizedBox(height: 3),
            LinearProgressIndicator(
              value:
                  r.count /
                  (m!.overview.totalUsers == 0 ? 1 : m.overview.totalUsers),
              color: brand,
              backgroundColor: menu.tint,
            ),
          ],
          if (rows.isEmpty)
            Text(
              'View subscription details',
              style: type(11, true, menu.accent),
            ),
        ],
      ),
      tap: open,
    );
  }

  Widget activity(AdminMetrics? m) {
    final recent = m?.recentUsers ?? <RecentUser>[];
    final entries = <(DateTime, Widget)>[
      for (final u in recent)
        (
          u.createdAt,
          entry(
            u.role == 'trainer' ? 'Trainer signup' : 'New signup',
            '${u.email} · ${DateFormat.MMMd('en_US').format(u.createdAt.toLocal())}',
            u.role == 'trainer' ? Icons.fitness_center : Icons.person_outline,
            () => users('all', 'Users', query: u.email),
          ),
        ),
      for (final w in c.withdrawals.where((e) => e.isOpen))
        (
          w.createdAt,
          entry(
            'Withdrawal request',
            '${w.withdrawalMethod} · ${DateFormat.MMMd('en_US').format(w.createdAt.toLocal())}',
            Icons.payments_outlined,
            withdrawals,
          ),
        ),
    ]..sort((a, b) => b.$1.compareTo(a.$1));
    void all() => sheet(
      'Live Activity Feed',
      entries.isEmpty
          ? const Text('No recent activity available')
          : Column(children: entries.map((e) => e.$2).toList()),
    );
    return frame(
      Column(
        children: [
          heading('Live Activity Feed', Icons.sensors, all),
          if (entries.isEmpty)
            Text('No recent activity available', style: type(12, false, _tSec)),
          for (final e in entries.take(4)) e.$2,
        ],
      ),
      tap: all,
    );
  }

  Widget management(AdminMetrics? m) {
    final recent =
        m?.recentUsers.where((u) => u.role == 'trainer').toList() ??
        <RecentUser>[];
    final options = {'all': 'All', 'active': 'Active', 'pending': 'Pending'};
    return frame(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          heading(
            'Trainer Management',
            Icons.groups_outlined,
            () => trainers(),
          ),
          Wrap(
            spacing: 3,
            children: [
              for (final e in options.entries)
                Semantics(
                  selected: trainerFilter == e.key,
                  button: true,
                  child: InkWell(
                    onTap: () => setState(() => trainerFilter = e.key),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 7),
                      child: Container(
                        decoration: trainerFilter == e.key
                            ? P2PAccentPill.decoration(radius: 20)
                            : BoxDecoration(
                                border: Border.all(color: _border),
                                borderRadius: BorderRadius.circular(20),
                              ),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 6,
                        ),
                        child: Text(
                          e.value,
                          style: type(
                            10,
                            true,
                            trainerFilter == e.key ? Colors.white : _tPrim,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          entry(
            'Total Trainers',
            _num(m == null ? null : trainerCount(m)),
            Icons.groups_outlined,
            () => trainers(),
            count: true,
          ),
          Text('Recent trainer signups', style: type(11, false, _tSec)),
          for (final e in [
            ('active', 'Verified', Icons.check_circle_outline),
            ('pending', 'Pending review', Icons.schedule),
            if (recent.any((u) => u.isSuspended != null))
              ('suspended', 'Suspended', Icons.block),
          ])
            if (trainerFilter == 'all' || trainerFilter == e.$1)
              entry(
                e.$2,
                _num(
                  m == null
                      ? null
                      : recent
                            .where(
                              (u) => e.$1 == 'suspended'
                                  ? u.isSuspended == true
                                  : u.isSuspended != true &&
                                        u.isVerified == (e.$1 == 'active'),
                            )
                            .length,
                ),
                e.$3,
                () => trainers(e.$1),
                count: true,
              ),
        ],
      ),
      tap: () => trainers(trainerFilter),
    );
  }
}

class _Trend extends CustomPainter {
  final Color brand;
  final List<int> values;
  _Trend(this.brand, this.values);
  @override
  void paint(Canvas canvas, Size size) {
    final max = values.fold<int>(1, (a, b) => a > b ? a : b);
    final p = Path();
    final dots = <Offset>[];
    for (int i = 0; i < values.length; i++) {
      final x = i * size.width / (values.length - 1),
          y = size.height - 4 - (size.height - 8) * values[i] / max;
      if (i == 0) {
        p.moveTo(x, y);
      } else {
        final mid = (dots.last.dx + x) / 2;
        p.cubicTo(mid, dots.last.dy, mid, y, x, y);
      }
      dots.add(Offset(x, y));
    }
    final area = Path.from(p)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(
      area,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [brand.withValues(alpha: .35), brand.withValues(alpha: .02)],
        ).createShader(Offset.zero & size),
    );
    canvas.drawPath(
      p,
      Paint()
        ..color = brand
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
    if (values.length == 7)
      for (final d in dots) {
        canvas.drawCircle(d, 3, Paint()..color = brand);
        canvas.drawCircle(d, 1.5, Paint()..color = Colors.white);
      }
  }

  @override
  bool shouldRepaint(_Trend old) => true;
}

class _Mesh extends CustomPainter {
  final Color brand;
  _Mesh(this.brand);
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..shader = LinearGradient(
          colors: [
            const Color(0xff101012),
            Color.lerp(Colors.black, brand, .36)!,
          ],
        ).createShader(Offset.zero & size),
    );
    for (var i = 0; i < 46; i++) {
      final t = i / 46;
      canvas.drawPath(
        Path()
          ..moveTo(.31 * w, h * (1.4 - t * .27))
          ..cubicTo(
            .6 * w,
            h * (.3 + t * .47),
            .69 * w,
            h * (1 - t),
            w,
            h * (-.5 + t),
          ),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = .5
          ..color = brand.withValues(alpha: .23),
      );
    }
  }

  @override
  bool shouldRepaint(_Mesh old) => brand != old.brand;
}

class _OnboardedGymsSheet extends StatelessWidget {
  final AdminDashboardController c;
  const _OnboardedGymsSheet({required this.c});

  @override
  Widget build(BuildContext context) => Obx(() {
    final gyms = EnterpriseGymModel.activatedPartners
        .where(
          (gym) =>
              gym.tenantId != null && c.onboardedGyms.containsKey(gym.tenantId),
        )
        .toList();
    return Container(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height * .78,
      ),
      decoration: BoxDecoration(
        gradient: P2PGradients.sheet,
        borderRadius: BorderRadius.vertical(top: Radius.circular(28.r)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 24.h),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 42.w,
                height: 4.h,
                decoration: BoxDecoration(
                  color: const Color(0xFFD1D5DB),
                  borderRadius: BorderRadius.circular(4.r),
                ),
              ),
              SizedBox(height: 16.h),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Gyms Onboarded',
                          style: TextStyle(
                            fontSize: 22.sp,
                            fontWeight: AppFontWeight.section,
                            color: _tPrim,
                          ),
                        ),
                        Text(
                          c.onboardedGymsError
                              ? 'Live gym data unavailable'
                              : 'Active partner gyms',
                          style: TextStyle(
                            fontSize: 13.sp,
                            color: c.onboardedGymsError
                                ? Colors.red.shade700
                                : _tSec,
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: c.onboardedGymsLoading
                        ? null
                        : c.fetchOnboardedGyms,
                    icon: const Icon(Icons.refresh_rounded),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close_rounded),
                  ),
                ],
              ),
              SizedBox(height: 10.h),
              if (c.onboardedGymsLoading)
                const Padding(
                  padding: EdgeInsets.all(32),
                  child: CircularProgressIndicator(),
                )
              else if (c.onboardedGymsError)
                Padding(
                  padding: EdgeInsets.all(24.w),
                  child: const Text(
                    'Live counts could not be loaded. Pull to refresh the dashboard or try again.',
                  ),
                )
              else
                Flexible(
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: gyms.length,
                    separatorBuilder: (_, __) => SizedBox(height: 12.h),
                    itemBuilder: (_, i) => _OnboardedGymCard(
                      gym: gyms[i],
                      stats: c.onboardedGyms[gyms[i].tenantId]!,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  });
}

class _OnboardedGymCard extends StatelessWidget {
  final EnterpriseGymModel gym;
  final OnboardedGymStats stats;
  const _OnboardedGymCard({required this.gym, required this.stats});

  @override
  Widget build(BuildContext context) => InkWell(
    borderRadius: BorderRadius.circular(18.r),
    onTap: () => Get.toNamed(
      AppRoute.adminUserListScreen,
      arguments: {
        'filter': 'all',
        'title': '${gym.name} Members',
        'tenantId': gym.tenantId,
      },
    ),
    child: Ink(
      padding: EdgeInsets.all(16.w),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18.r),
        border: Border.all(color: _border),
      ),
      child: Column(
        children: [
          Row(
            children: [
              GymBrandLogo(gym: gym, size: 64.r, borderRadius: 10.r),
              SizedBox(width: 14.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      gym.name,
                      style: TextStyle(
                        fontSize: 17.sp,
                        fontWeight: AppFontWeight.section,
                        color: _tPrim,
                      ),
                    ),
                    Text(
                      gym.address,
                      maxLines: 2,
                      style: TextStyle(fontSize: 12.sp, color: _tSec),
                    ),
                  ],
                ),
              ),
              Container(
                padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 7.h),
                decoration: BoxDecoration(
                  color: const Color(0xFFDCFCE7),
                  borderRadius: BorderRadius.circular(20.r),
                ),
                child: Text(
                  'Live',
                  style: TextStyle(
                    fontSize: 11.sp,
                    fontWeight: AppFontWeight.label,
                    color: const Color(0xFF16A34A),
                  ),
                ),
              ),
              Icon(Icons.chevron_right_rounded, color: _tSec, size: 22.sp),
            ],
          ),
          SizedBox(height: 16.h),
          Row(
            children: [
              _GymStat('${stats.members}', 'Members'),
              _GymStat('${stats.trainers}', 'Trainers'),
              _GymStat(stats.classes?.toString() ?? '—', 'Classes'),
              _GymStat('${stats.staff}', 'Staff'),
            ],
          ),
        ],
      ),
    ),
  );
}

class _GymStat extends StatelessWidget {
  final String value, label;
  const _GymStat(this.value, this.label);
  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      children: [
        Text(
          value,
          style: TextStyle(
            fontSize: 18.sp,
            fontWeight: AppFontWeight.stat,
            color: _tPrim,
          ),
        ),
        Text(
          label,
          style: TextStyle(fontSize: 10.sp, color: _tSec),
        ),
      ],
    ),
  );
}

class _WithdrawalCard extends StatelessWidget {
  final WithdrawalItem w;
  final AdminDashboardController c;
  const _WithdrawalCard({required this.w, required this.c});

  Future<void> _record(BuildContext context) async {
    String reference = '';
    final result = await showDialog<String>(
      context: context,
      builder: (dialog) => StatefulBuilder(builder: (context, update) => AlertDialog(
        title: const Text('Record completed transfer'),
        content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text('Confirm ${w.amountDollars.toStringAsFixed(2)} USD reached ${w.trainerId}. This only updates the ledger.'),
          TextField(
            maxLength: 100,
            decoration: const InputDecoration(labelText: 'Transfer reference'),
            onChanged: (value) => update(() => reference = value.trim()),
          ),
        ])),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('Cancel')),
          FilledButton(
            onPressed: RegExp(r'^[A-Za-z0-9][A-Za-z0-9._-]{5,99}

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final loading = c.actionLoading.isNotEmpty;
      return Container(
        margin: EdgeInsets.only(bottom: 12.h),
        padding: EdgeInsets.all(14.w),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12.r),
          border: Border.all(color: _border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        w.trainerId,
                        style: TextStyle(
                          fontSize: 14.sp,
                          fontWeight: AppFontWeight.label,
                          color: _tPrim,
                        ),
                      ),
                      Text(
                        '${_fmt(w.createdAt)} · ${w.withdrawalMethod}',
                        style: TextStyle(fontSize: 11.sp, color: _tSec),
                      ),
                    ],
                  ),
                ),
                Text(
                  '\$${w.amountDollars.toStringAsFixed(2)}',
                  style: TextStyle(
                    fontSize: 18.sp,
                    fontWeight: AppFontWeight.display,
                    color: AccountSummary.of(context).accent,
                  ),
                ),
              ],
            ),
            SizedBox(height: 8.h),
            SelectableText(w.paymentEmail),
            SizedBox(height: 8.h),
            if (!w.isPending) ...[
              const Text('Approved · Awaiting external payment'),
              const Text('Verify the recipient and complete the transfer externally first.'),
              OutlinedButton(
                onPressed: loading ? null : () => _record(context),
                child: const Text('Record completed transfer'),
              ),
            ] else
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    onPressed: loading ? null : () => c.approve(w.id),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AccountSummary.of(context).accent,
                      foregroundColor: Colors.white,
                      padding: EdgeInsets.symmetric(vertical: 10.h),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10.r),
                      ),
                    ),
                    child: loading
                        ? SizedBox(
                            width: 16.w,
                            height: 16.w,
                            child: const CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Text(
                            'Approve',
                            style: TextStyle(
                              fontWeight: AppFontWeight.label,
                              fontSize: 13.sp,
                            ),
                          ),
                  ),
                ),
                SizedBox(width: 10.w),
                Expanded(
                  child: OutlinedButton(
                    onPressed: loading ? null : () => c.reject(w.id),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: const Color(0xFFDC2626),
                      side: const BorderSide(color: Color(0xFFDC2626)),
                      padding: EdgeInsets.symmetric(vertical: 10.h),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10.r),
                      ),
                    ),
                    child: Text(
                      'Reject',
                      style: TextStyle(
                        fontWeight: AppFontWeight.label,
                        fontSize: 13.sp,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    });
  }

  String _fmt(DateTime dt) => '${dt.month}/${dt.day}/${dt.year}';
}

class _LiveDot extends StatefulWidget {
  const _LiveDot();

  @override
  State<_LiveDot> createState() => _LiveDotState();
}

class _LiveDotState extends State<_LiveDot> with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 850),
    lowerBound: 0.32,
    value: 1,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _pulse.stop();
      _pulse.value = 1;
    } else if (!_pulse.isAnimating) {
      _pulse.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
    opacity: _pulse,
    child: const DecoratedBox(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: Color(0xFF53F59D),
        boxShadow: [BoxShadow(color: Color(0x6053F59D), blurRadius: 5)],
      ),
      child: SizedBox.square(dimension: 7),
    ),
  );
}
).hasMatch(reference)
                ? () => Navigator.pop(dialog, reference) : null,
            child: const Text('Confirm receipt'),
          ),
        ],
      )),
    );
    if (result != null && context.mounted) await c.recordTransfer(w.id, result);
  }

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final loading = c.actionLoading == w.id;
      return Container(
        margin: EdgeInsets.only(bottom: 12.h),
        padding: EdgeInsets.all(14.w),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12.r),
          border: Border.all(color: _border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        w.trainerId,
                        style: TextStyle(
                          fontSize: 14.sp,
                          fontWeight: AppFontWeight.label,
                          color: _tPrim,
                        ),
                      ),
                      Text(
                        '${_fmt(w.createdAt)} · ${w.withdrawalMethod}',
                        style: TextStyle(fontSize: 11.sp, color: _tSec),
                      ),
                    ],
                  ),
                ),
                Text(
                  '\$${w.amountDollars.toStringAsFixed(2)}',
                  style: TextStyle(
                    fontSize: 18.sp,
                    fontWeight: AppFontWeight.display,
                    color: AccountSummary.of(context).accent,
                  ),
                ),
              ],
            ),
            SizedBox(height: 12.h),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    onPressed: loading ? null : () => c.approve(w.id),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AccountSummary.of(context).accent,
                      foregroundColor: Colors.white,
                      padding: EdgeInsets.symmetric(vertical: 10.h),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10.r),
                      ),
                    ),
                    child: loading
                        ? SizedBox(
                            width: 16.w,
                            height: 16.w,
                            child: const CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Text(
                            'Approve',
                            style: TextStyle(
                              fontWeight: AppFontWeight.label,
                              fontSize: 13.sp,
                            ),
                          ),
                  ),
                ),
                SizedBox(width: 10.w),
                Expanded(
                  child: OutlinedButton(
                    onPressed: loading ? null : () => c.reject(w.id),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: const Color(0xFFDC2626),
                      side: const BorderSide(color: Color(0xFFDC2626)),
                      padding: EdgeInsets.symmetric(vertical: 10.h),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10.r),
                      ),
                    ),
                    child: Text(
                      'Reject',
                      style: TextStyle(
                        fontWeight: AppFontWeight.label,
                        fontSize: 13.sp,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    });
  }

  String _fmt(DateTime dt) => '${dt.month}/${dt.day}/${dt.year}';
}

class _LiveDot extends StatefulWidget {
  const _LiveDot();

  @override
  State<_LiveDot> createState() => _LiveDotState();
}

class _LiveDotState extends State<_LiveDot> with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 850),
    lowerBound: 0.32,
    value: 1,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _pulse.stop();
      _pulse.value = 1;
    } else if (!_pulse.isAnimating) {
      _pulse.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
    opacity: _pulse,
    child: const DecoratedBox(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: Color(0xFF53F59D),
        boxShadow: [BoxShadow(color: Color(0x6053F59D), blurRadius: 5)],
      ),
      child: SizedBox.square(dimension: 7),
    ),
  );
}
