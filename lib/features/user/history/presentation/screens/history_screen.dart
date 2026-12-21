import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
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
              child: CustomPaint(
                painter: _HistoryBackdropWaves(accent),
              ),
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
                pinned: true,
                bottom: PreferredSize(
                  preferredSize: Size.fromHeight(66.h),
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(16.w, 0, 16.w, 8.h),
                    child: Obx(
                      () => Container(
                        height: 56.h,
                        padding: EdgeInsets.all(4.r),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(17.r),
                          border: Border.all(color: const Color(0xFFF0F0F2)),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.04),
                              blurRadius: 18,
                              offset: const Offset(0, 6),
                            ),
                          ],
                        ),
                        child: Row(
                          children: [
                            _buildTabItem(
                              context,
                              controller,
                              'All',
                              'Workouts',
                              Icons.grid_view_rounded,
                              0,
                            ),
                            _buildTabItem(
                              context,
                              controller,
                              'Pending',
                              'Need review',
                              Icons.schedule_rounded,
                              1,
                            ),
                            _buildTabItem(
                              context,
                              controller,
                              'Complete',
                              'Finished',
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
                padding: EdgeInsets.fromLTRB(16.w, 15.h, 16.w, 6.h),
                sliver: SliverToBoxAdapter(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Container(
                                  width: 4.w,
                                  height: 20.h,
                                  decoration: BoxDecoration(
                                    color: accent,
                                    borderRadius: BorderRadius.circular(3.r),
                                  ),
                                ),
                                SizedBox(width: 8.w),
                                Expanded(
                                  child: Text(
                                    'Recent Workouts',
                                    style: TextStyle(
                                      fontSize: 21.sp,
                                      letterSpacing: -.55,
                                      height: 1.1,
                                      fontWeight: FontWeight.w700,
                                      color: const Color(0xFF0F172A),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            SizedBox(height: 5.h),
                            Text(
                              'Track and manage your workout plans.',
                              style: TextStyle(
                                fontSize: 12.5.sp,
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
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(999.r),
                              border: Border.all(
                                color: const Color(0xFFF0F0F2),
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.05),
                                  blurRadius: 12,
                                  offset: const Offset(0, 4),
                                ),
                              ],
                            ),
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
                                  controller.latestFirst ? 'Latest' : 'Oldest',
                                  style: TextStyle(
                                    fontSize: 12.sp,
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
                        title: 'No workouts yet.',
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
                            onDismiss: () => controller.dismissWorkout(workout),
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
    BuildContext context,
    HistoryController controller,
    String label,
    String caption,
    IconData icon,
    int index,
  ) {
    final isSelected = controller.selectedTab == index;

    return Expanded(
      child: InkWell(
        borderRadius: BorderRadius.circular(14.r),
        onTap: () => controller.onTabSelected(index),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          alignment: Alignment.center,
          decoration: isSelected && P2PAccentPill.appliesToCurrentBrand
              ? P2PAccentPill.decoration(radius: 14.r)
              : BoxDecoration(
                  color: isSelected
                      ? Theme.of(context).colorScheme.primary
                      : Colors.transparent,
                  borderRadius: BorderRadius.circular(14.r),
                ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 17.sp,
                color: isSelected
                    ? Theme.of(context).colorScheme.onPrimary
                    : const Color(0xFF777982),
              ),
              SizedBox(width: 6.w),
              Flexible(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 12.sp,
                        height: 1,
                        fontWeight: AppFontWeight.label,
                        color: isSelected
                            ? Theme.of(context).colorScheme.onPrimary
                            : const Color(0xFF545761),
                      ),
                    ),
                    SizedBox(height: 3.h),
                    Text(
                      caption,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 9.5.sp,
                        height: 1,
                        fontWeight: AppFontWeight.body,
                        color: isSelected
                            ? Colors.white.withValues(alpha: 0.84)
                            : const Color(0xFF9698A0),
                      ),
                    ),
                  ],
                ),
              ),
            ],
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
    final lightAccent = Color.lerp(accent, const Color(0xFFFFA94D), 0.35) ?? accent;
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24.r),
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFFFFCF9), Colors.white],
        ),
        border: Border.all(
          color: accent.withValues(alpha: 0.16),
          width: 1.2,
        ),
        boxShadow: [
          BoxShadow(
            color: accent.withValues(alpha: 0.12),
            blurRadius: 24,
            offset: const Offset(0, 10),
          ),
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.035),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(24.r),
        child: Stack(
          children: [
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: 82.h,
              child: IgnorePointer(
                child: CustomPaint(
                  painter: _EmptyCardBottomWaves(accent),
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(24.w, 40.h, 24.w, 72.h),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(
                    width: 118.r,
                    height: 104.r,
                    child: Stack(
                      alignment: Alignment.center,
                      clipBehavior: Clip.none,
                      children: [
                        Positioned(
                          top: 0,
                          right: 6.r,
                          child: CustomPaint(
                            size: Size(28.r, 24.r),
                            painter: _SparkleAccentPainter(accent),
                          ),
                        ),
                        Container(
                          width: 84.r,
                          height: 84.r,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(24.r),
                            gradient: LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: [
                                Color.lerp(Colors.white, accent, 0.08)!,
                                Color.lerp(Colors.white, accent, 0.24)!,
                              ],
                            ),
                            border: Border.all(
                              color: Colors.white.withValues(alpha: 0.9),
                              width: 1.5,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: accent.withValues(alpha: 0.20),
                                blurRadius: 18,
                                offset: const Offset(0, 8),
                              ),
                            ],
                          ),
                          child: Icon(
                            Icons.fitness_center_rounded,
                            size: 40.sp,
                            color: accent,
                          ),
                        ),
                      ],
                    ),
                  ),
                  SizedBox(height: 18.h),
                  Text(
                    title,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 20.sp,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -0.35,
                      color: const Color(0xFF0F172A),
                    ),
                  ),
                  SizedBox(height: 8.h),
                  Text(
                    subtitle,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 13.5.sp,
                      height: 1.35,
                      fontWeight: FontWeight.w500,
                      color: const Color(0xFF6B7280),
                    ),
                  ),
                  SizedBox(height: 24.h),
                  Semantics(
                    button: true,
                    label: 'Refresh workouts',
                    child: Material(
                      color: Colors.transparent,
                      child: Ink(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(999.r),
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [lightAccent, accent],
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: accent.withValues(alpha: 0.34),
                              blurRadius: 16,
                              offset: const Offset(0, 6),
                            ),
                          ],
                        ),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(999.r),
                          onTap: () {
                            onRefresh();
                          },
                          child: Padding(
                            padding: EdgeInsets.symmetric(
                              horizontal: 30.w,
                              vertical: 13.h,
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  'Refresh',
                                  style: TextStyle(
                                    fontSize: 14.5.sp,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white,
                                    letterSpacing: -0.1,
                                  ),
                                ),
                                SizedBox(width: 8.w),
                                Icon(
                                  Icons.refresh_rounded,
                                  size: 18.sp,
                                  color: Colors.white,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SparkleAccentPainter extends CustomPainter {
  const _SparkleAccentPainter(this.accent);
  final Color accent;

  @override
  void paint(Canvas canvas, Size size) {
    final p1 = Paint()
      ..color = accent
      ..strokeWidth = 3.0
      ..strokeCap = StrokeCap.round;
    final p2 = Paint()
      ..color = accent.withValues(alpha: 0.72)
      ..strokeWidth = 2.8
      ..strokeCap = StrokeCap.round;
    final p3 = Paint()
      ..color = accent.withValues(alpha: 0.45)
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round;

    canvas.drawLine(
      Offset(size.width * 0.16, size.height * 0.12),
      Offset(size.width * 0.24, size.height * 0.56),
      p1,
    );
    canvas.drawLine(
      Offset(size.width * 0.62, size.height * 0.22),
      Offset(size.width * 0.48, size.height * 0.66),
      p2,
    );
    canvas.drawLine(
      Offset(size.width * 0.94, size.height * 0.62),
      Offset(size.width * 0.68, size.height * 0.88),
      p3,
    );
  }

  @override
  bool shouldRepaint(_SparkleAccentPainter old) => old.accent != accent;
}

class _EmptyCardBottomWaves extends CustomPainter {
  const _EmptyCardBottomWaves(this.accent);
  final Color accent;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final backWave = Path()
      ..moveTo(0, h * 0.58)
      ..cubicTo(w * 0.26, h * 0.28, w * 0.54, h * 0.88, w, h * 0.34)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();

    final frontWave = Path()
      ..moveTo(0, h * 0.78)
      ..cubicTo(w * 0.34, h * 0.98, w * 0.68, h * 0.42, w, h * 0.18)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();

    final backPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.centerLeft,
        end: Alignment.centerRight,
        colors: [
          accent.withValues(alpha: 0.24),
          accent.withValues(alpha: 0.12),
          accent.withValues(alpha: 0.30),
        ],
      ).createShader(Rect.fromLTWH(0, 0, w, h));

    final frontPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.centerLeft,
        end: Alignment.centerRight,
        colors: [
          accent.withValues(alpha: 0.10),
          accent.withValues(alpha: 0.22),
          accent.withValues(alpha: 0.58),
        ],
      ).createShader(Rect.fromLTWH(0, 0, w, h));

    canvas.drawPath(backWave, backPaint);
    canvas.drawPath(frontWave, frontPaint);
  }

  @override
  bool shouldRepaint(_EmptyCardBottomWaves old) => old.accent != accent;
}

class _HistoryBackdropWaves extends CustomPainter {
  const _HistoryBackdropWaves(this.accent);
  final Color accent;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = math.min(w * .45, 220.0);

    final ambientWash = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topRight,
        end: Alignment.bottomLeft,
        colors: [
          accent.withValues(alpha: .16),
          accent.withValues(alpha: .05),
          accent.withValues(alpha: .02),
        ],
        stops: const [0, .35, 1],
      ).createShader(Rect.fromLTWH(0, 0, w, size.height));
    canvas.drawRect(Rect.fromLTWH(0, 0, w, size.height), ambientWash);

    for (final back in [true, false]) {
      final path = Path()
        ..moveTo(w * .34, h)
        ..cubicTo(
          w * .64,
          h * .88,
          w * .72,
          h * (back ? -.10 : .30),
          w,
          -h * .05,
        )
        ..lineTo(w, h)
        ..close();
      final paint = Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            accent.withValues(alpha: back ? .22 : .42),
            accent.withValues(alpha: 0),
          ],
          stops: const [0, .92],
        ).createShader(Rect.fromLTWH(0, 0, w, h));
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(_HistoryBackdropWaves old) => old.accent != accent;
}
