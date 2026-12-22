import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';

import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/features/home/widgets/feed_app_bar.dart';
import 'package:pler_to_pler_app/features/user/history/presentation/controllers/history_controller.dart';
import 'package:pler_to_pler_app/features/user/history/presentation/screens/widgets/history_card.dart';
import 'package:pler_to_pler_app/features/user/history/presentation/screens/widgets/history_shimmer.dart';
import 'package:pler_to_pler_app/features/user/workout/data/models/workout_model.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = HistoryController.to;
    final accent = TenantBrandService.to.primaryColor;

    return Stack(
      children: [
        Positioned.fill(
          child: ColoredBox(
            color: TenantBrandService.to.scaffoldBackground,
            child: IgnorePointer(
              child: CustomPaint(painter: _HistoryBackdropWaves(accent)),
            ),
          ),
        ),
        SafeArea(
          bottom: false,
          child: RefreshIndicator(
            color: accent,
            backgroundColor: Theme.of(context).scaffoldBackgroundColor,
            onRefresh: controller.refresh,
            edgeOffset: MediaQuery.heightOf(context) * 0.2,
            child: CustomScrollView(
              controller: controller.scrollController,
              physics: const AlwaysScrollableScrollPhysics(
                parent: BouncingScrollPhysics(),
              ),
              slivers: [
                FeedAppBarSliver(
                  brandTitle: TenantBrandService.to.isWhiteLabeled
                      ? null
                      : const _HistoryBrandTitle(),
                  glassAccent: accent,
                  pinned: true,
                  bottom: PreferredSize(
                    preferredSize: Size.fromHeight(56.h),
                    child: Padding(
                      padding: EdgeInsets.fromLTRB(16.w, 2.h, 16.w, 6.h),
                      child: Obx(
                        () => Container(
                          height: 46.h,
                          padding: EdgeInsets.all(3.5.r),
                          decoration: _glass(99),
                          child: Row(
                            children: [
                              _buildTabItem(
                                controller,
                                'All Workouts',
                                Icons.filter_none_rounded,
                                0,
                              ),
                              _buildTabItem(
                                controller,
                                'Pending',
                                Icons.schedule_rounded,
                                1,
                              ),
                              _buildTabItem(
                                controller,
                                'Complete',
                                Icons.check_circle_outline_rounded,
                                2,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                SliverPadding(
                  padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 6.h),
                  sliver: SliverToBoxAdapter(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Recent Workouts',
                                style: TextStyle(
                                  fontSize: 17.sp,
                                  letterSpacing: -.45,
                                  height: 1.1,
                                  fontWeight: FontWeight.w400,
                                  color: const Color(0xFF12151C),
                                ),
                              ),
                              SizedBox(height: 3.h),
                              Text(
                                'Track and manage your workout plans.',
                                style: TextStyle(
                                  fontSize: 11.sp,
                                  height: 1.2,
                                  fontWeight: AppFontWeight.body,
                                  color: const Color(0xFF6B7280),
                                ),
                              ),
                            ],
                          ),
                        ),
                        SizedBox(width: 12.w),
                        Obx(
                          () => PopupMenuButton<bool>(
                            tooltip: 'Sort workouts',
                            initialValue: controller.latestFirst,
                            onSelected: controller.setLatestFirst,
                            itemBuilder: (_) => const [
                              PopupMenuItem(
                                value: true,
                                child: Text('Latest first'),
                              ),
                              PopupMenuItem(
                                value: false,
                                child: Text('Oldest first'),
                              ),
                            ],
                            child: Container(
                              padding: EdgeInsets.symmetric(
                                horizontal: 12.w,
                                vertical: 9.h,
                              ),
                              decoration: _glass(99),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.swap_vert_rounded,
                                    size: 17.sp,
                                    color: const Color(0xFF686B75),
                                  ),
                                  SizedBox(width: 4.w),
                                  Text(
                                    controller.latestFirst
                                        ? 'Latest'
                                        : 'Oldest',
                                    style: TextStyle(
                                      fontSize: 11.sp,
                                      fontWeight: AppFontWeight.label,
                                      color: const Color(0xFF545761),
                                    ),
                                  ),
                                  SizedBox(width: 2.w),
                                  Icon(
                                    Icons.keyboard_arrow_down_rounded,
                                    size: 17.sp,
                                    color: const Color(0xFF686B75),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                Obx(() {
                  switch (controller.loadingState) {
                    case LoadingState.initial:
                    case LoadingState.loading:
                      return const HistoryShimmer().asSliver;
                    case LoadingState.offline:
                    case LoadingState.error:
                      return _emptyState(
                        controller,
                        accent,
                        title: 'Failed to load history.',
                        subtitle: 'Please try again.',
                      );
                    case LoadingState.loaded:
                      if (controller.workouts.isEmpty) {
                        return _emptyState(
                          controller,
                          accent,
                          title: 'No workouts yet',
                          subtitle: 'Your generated plans will appear here.',
                        );
                      }
                      return SliverPadding(
                        padding: EdgeInsets.fromLTRB(
                          16.w,
                          8.h,
                          16.w,
                          (140.h).clamp(126.0, 190.0).toDouble(),
                        ),
                        sliver: SliverList.builder(
                          itemCount: controller.displayedWorkouts.length,
                          itemBuilder: (context, index) {
                            final workout = controller.displayedWorkouts[index];
                            return HistoryCard(
                              key: ValueKey(workout.id ?? 'workout-$index'),
                              workout: workout,
                              onViewDetails: () =>
                                  controller.openWorkoutDetails(workout),
                              onDismiss: () =>
                                  controller.dismissWorkout(workout),
                              onRetryGeneration: () =>
                                  controller.retryGeneration(workout),
                              onAssignedClientsTap:
                                  workout.assignedClients.isEmpty
                                  ? null
                                  : () => _showAssignedClients(
                                      context,
                                      workout.assignedClients,
                                    ),
                              onClientTap: workout.assignedClients.isEmpty
                                  ? null
                                  : (_) => _showAssignedClients(
                                      context,
                                      workout.assignedClients,
                                    ),
                            );
                          },
                        ),
                      );
                  }
                }),
                PaginationLoaderSliver(controller: controller),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _emptyState(
    HistoryController controller,
    Color accent, {
    required String title,
    required String subtitle,
  }) {
    return SliverPadding(
      padding: EdgeInsets.fromLTRB(
        16.w,
        14.h,
        16.w,
        (132.h).clamp(118.0, 176.0).toDouble(),
      ),
      sliver: SliverFillRemaining(
        hasScrollBody: false,
        child: Align(
          alignment: Alignment.topCenter,
          child: _WorkoutsEmptyCard(
            accent: accent,
            title: title,
            subtitle: subtitle,
            onRefresh: controller.refresh,
          ),
        ),
      ),
    );
  }

  Widget _buildTabItem(
    HistoryController controller,
    String label,
    IconData icon,
    int index,
  ) {
    final selected = controller.selectedTab == index;
    final count = index == 0 ? null : controller.loadedCount(index);
    final color = selected ? Colors.white : const Color(0xff161521);
    final accent = TenantBrandService.to.primaryColor;
    return Expanded(
      child: Semantics(
        selected: selected,
        button: true,
        child: InkWell(
          borderRadius: BorderRadius.circular(99),
          onTap: () => controller.onTabSelected(index),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 190),
            alignment: Alignment.center,
            padding: const EdgeInsets.symmetric(horizontal: 5),
            decoration: selected
                ? _glass(99, accent: accent)
                : BoxDecoration(borderRadius: BorderRadius.circular(99)),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Row(
                children: [
                  Icon(icon, size: 15.sp, color: color),
                  SizedBox(width: 5.w),
                  Text(
                    label,
                    style: TextStyle(
                      color: color,
                      fontSize: 11.sp,
                      fontWeight: AppFontWeight.label,
                    ),
                  ),
                  if (count != null && count > 0) ...[
                    SizedBox(width: 5.w),
                    Tooltip(
                      message: '$count loaded workouts',
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white70,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          '$count',
                          style: TextStyle(
                            fontSize: 10.sp,
                            color: Colors.black87,
                          ),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _showAssignedClients(
    BuildContext context,
    List<WorkoutAssignedClient> clients,
  ) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      showDragHandle: true,
      isScrollControlled: true,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
      ),
      builder: (_) => SafeArea(
        child: Padding(
          padding: EdgeInsets.fromLTRB(20.w, 4.h, 20.w, 20.h),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Assigned clients',
                style: TextStyle(
                  fontSize: 18.sp,
                  fontWeight: FontWeight.w600,
                  color: const Color(0xFF17181C),
                ),
              ),
              SizedBox(height: 10.h),
              ConstrainedBox(
                constraints: BoxConstraints(maxHeight: 420.h),
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: clients.length,
                  separatorBuilder: (_, __) => const Divider(height: 1),
                  itemBuilder: (_, index) {
                    final client = clients[index];
                    return ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: CustomNetworkImage(
                        imageUrl: client.profilePicture,
                        height: 40.r,
                        width: 40.r,
                        boxShape: BoxShape.circle,
                        backgroundColor: const Color(0xFFFFF1E7),
                        fallbackAsset: Center(
                          child: Text(
                            client.initials,
                            style: TextStyle(
                              fontSize: 12.sp,
                              fontWeight: AppFontWeight.label,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          ),
                        ),
                      ),
                      title: Text(
                        client.name,
                        style: TextStyle(
                          fontSize: 14.sp,
                          fontWeight: AppFontWeight.label,
                        ),
                      ),
                      subtitle: Text(
                        'Assigned to this workout',
                        style: TextStyle(
                          fontSize: 11.sp,
                          color: const Color(0xFF858791),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HistoryBrandTitle extends StatelessWidget {
  const _HistoryBrandTitle();

  @override
  Widget build(BuildContext context) {
    return FittedBox(
      alignment: Alignment.centerLeft,
      fit: BoxFit.scaleDown,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Image.asset(
                'assets/images/app_logo.png',
                width: 34.r,
                height: 34.r,
                excludeFromSemantics: true,
              ),
              SizedBox(width: 8.w),
              Text.rich(
                TextSpan(
                  children: [
                    const TextSpan(
                      text: 'P2P ',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    const TextSpan(text: 'FitTech '),
                    TextSpan(
                      text: 'AI',
                      style: TextStyle(
                        color: TenantBrandService.to.primaryColor,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
                style: TextStyle(
                  fontSize: 18.sp,
                  fontWeight: FontWeight.w400,
                  color: const Color(0xFF15151A),
                  letterSpacing: -.35,
                ),
              ),
            ],
          ),
          SizedBox(height: 3.h),
          Text(
            'POWERED BY P2P FITTECH AI',
            style: TextStyle(
              color: const Color(0xFF34343B),
              fontSize: 7.sp,
              fontWeight: AppFontWeight.label,
              letterSpacing: 1.85.w,
            ),
          ),
        ],
      ),
    );
  }
}

class _WorkoutsEmptyCard extends StatelessWidget {
  const _WorkoutsEmptyCard({
    required this.accent,
    required this.title,
    required this.subtitle,
    required this.onRefresh,
  });

  final Color accent;
  final String title;
  final String subtitle;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      decoration: _glass(30.r),
      clipBehavior: Clip.antiAlias,
      child: CustomPaint(
        painter: _HistoryBackdropWaves(accent, panel: true),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(height: 20.h),
            SizedBox(
              width: 210.r,
              height: 132.r,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  Transform.rotate(
                    angle: -.58,
                    child: Container(
                      width: 184.r,
                      height: 54.r,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.all(
                          Radius.elliptical(92.r, 27.r),
                        ),
                        border: Border.all(color: Colors.white, width: 1.4),
                        boxShadow: [
                          BoxShadow(
                            color: accent.withValues(alpha: .35),
                            blurRadius: 18,
                          ),
                        ],
                        gradient: LinearGradient(
                          colors: [
                            accent.withValues(alpha: .4),
                            Colors.white24,
                            Colors.white10,
                          ],
                        ),
                      ),
                    ),
                  ),
                  Container(
                    width: 72.r,
                    height: 72.r,
                    decoration: _glass(23.r).copyWith(
                      gradient: const LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [
                          Color(0xfffaf7ff),
                          Color(0xffa49aa9),
                          Color(0xffffd5b7),
                        ],
                      ),
                    ),
                    child: Transform.rotate(
                      angle: .7854,
                      child: Icon(
                        Icons.fitness_center_rounded,
                        color: Colors.white,
                        size: 36.r,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text(
                title,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 17.sp,
                  fontWeight: FontWeight.w400,
                  color: const Color(0xff191824),
                ),
              ),
            ),
            SizedBox(height: 8.h),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text(
                subtitle,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 11.sp,
                  height: 1.3,
                  fontWeight: AppFontWeight.body,
                  color: const Color(0xff464455),
                ),
              ),
            ),
            SizedBox(height: 22.h),
            DecoratedBox(
              decoration: _glass(99, accent: accent),
              child: TextButton.icon(
                onPressed: onRefresh,
                style: TextButton.styleFrom(
                  foregroundColor: Colors.white,
                  minimumSize: Size(132.w, 44),
                  textStyle: TextStyle(
                    fontSize: 11.sp,
                    fontWeight: AppFontWeight.label,
                  ),
                ),
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Refresh'),
              ),
            ),
            SizedBox(height: 32.h),
          ],
        ),
      ),
    );
  }
}

BoxDecoration _glass(double radius, {Color? accent}) => BoxDecoration(
  borderRadius: BorderRadius.circular(radius),
  border: Border.all(color: Colors.white70, width: 1.2),
  gradient: LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: accent == null
        ? const [Color(0xbfffffff), Color(0x27ffffff), Color(0x62ffffff)]
        : [
            Color.lerp(Colors.black, accent, .16)!,
            Color.lerp(Colors.black, accent, .5)!,
            accent,
          ],
  ),
  boxShadow: [
    BoxShadow(
      color: accent?.withValues(alpha: .38) ?? const Color(0x23302844),
      offset: const Offset(0, 9),
      blurRadius: 19,
    ),
  ],
);

class _HistoryBackdropWaves extends CustomPainter {
  const _HistoryBackdropWaves(this.accent, {this.panel = false});
  final Color accent;
  final bool panel;
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    if (!panel)
      canvas.drawRect(
        Offset.zero & size,
        Paint()
          ..shader = const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xfffffbf9), Color(0xffe6e4ee), Color(0xffcac8d6)],
          ).createShader(Offset.zero & size),
      );
    final path = Path()
      ..moveTo(w * .38, panel ? h * 1.1 : w * .44)
      ..quadraticBezierTo(
        w * .76,
        panel ? h * .84 : -w * .1,
        w * 1.15,
        panel ? h * .8 : w * .1,
      );
    for (final blur in [28.0, 8.0, 0.0]) {
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = blur + 1
        ..color = blur == 0 ? Colors.white70 : accent.withValues(alpha: .21);
      if (blur > 0) paint.maskFilter = MaskFilter.blur(BlurStyle.normal, blur);
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(_HistoryBackdropWaves old) =>
      old.accent != accent || old.panel != panel;
}
