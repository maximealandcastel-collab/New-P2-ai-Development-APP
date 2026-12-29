import 'package:pler_to_pler_app/widgets/coach_portrait.dart';
import 'package:pler_to_pler_app/features/home/widgets/ask_kimba_card.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/anam/presentation/arguments/anam_call_args.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/features/subscribe/data/models/trainer_details_model.dart';
import 'package:pler_to_pler_app/features/subscribe/presentation/controllers/subscribe_controller.dart';
import 'package:pler_to_pler_app/features/subscribe/presentation/screens/widgets/trainer_profile_shimmer.dart';

void _openBookingPaywall(String? trainerID) {
  if (trainerID == null || trainerID.trim().isEmpty) return;
  Get.toNamed(
    AppRoute.paywallScreen,
    arguments: {
      'nextRoute': AppRoute.subscribeSelectScreen,
      'nextArguments': trainerID,
    },
  );
}

class TrainerProfileScreen extends StatefulWidget {
  const TrainerProfileScreen({super.key});
  @override
  State<TrainerProfileScreen> createState() => _TrainerProfileScreenState();
}

class _TrainerProfileScreenState extends State<TrainerProfileScreen>
    with SingleTickerProviderStateMixin {
  final String? trainerID = Get.arguments as String?;
  final _ctrl = SubscribeController.to;
  late final TabController _tabs;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 3, vsync: this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _ctrl.fetchDetails(trainerID ?? '');
    });
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  bool get _isSubscribed {
    try {
      final sub = ProfileController.to.userData?.subscribedTrainer;
      return sub?.sId != null && sub!.sId == trainerID;
    } catch (_) {
      return false;
    }
  }

  String _tier(TrainerDetailsModel? t) {
    final price = t?.subscriptionPrice?.paid ?? 0;
    if (price >= 49) return 'Elite';
    if (price >= 29) return 'Pro';
    return 'Standard';
  }

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final loading = _ctrl.detailsLoadingState == LoadingState.initial ||
          _ctrl.detailsLoadingState == LoadingState.loading;
      final trainer = _ctrl.trainerDetails;

      if (loading) {
        return PearlScaffold(
          backgroundColor: Theme.of(context).scaffoldBackgroundColor,
          body: SafeArea(
            child: CustomScrollView(
              slivers: TrainerProfileShimmer.contentSlivers(),
            ),
          ),
        );
      }
      if (trainer == null) {
        return PearlScaffold(
          appBar: AppBar(leading: const BackButton()),
          body: Center(
            child: TextButton.icon(
              onPressed: () => _ctrl.fetchDetails(trainerID ?? ''),
              icon: const Icon(Icons.refresh_rounded),
              label: const Text('Unable to load trainer. Retry'),
            ),
          ),
        );
      }

      final subscribed = _isSubscribed;
      final name = trainer.name?.trim() ?? '';
      final specialty = trainer.specialty?.trim() ?? '';
      final price = trainer.subscriptionPrice?.paid;
      final summary = [
        if (price != null) '${_tier(trainer)} Trainer' else 'Trainer',
        if (specialty.isNotEmpty) specialty,
      ].join(' · ');

      return PearlScaffold(
        arc: PearlArc.lowerRight,
        body: SafeArea(
          child: Column(
            children: [
              Expanded(
                child: NestedScrollView(
                  headerSliverBuilder: (context, _) => [
                    _Portrait(photos: coachPhotos(trainer.profileImage, trainer.userId?.profilePicture)),
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: EdgeInsets.fromLTRB(18.w, 0, 18.w, 16.h),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              name.isEmpty ? 'Trainer' : name,
                              style: TextStyle(
                                fontSize: 23.sp,
                                fontWeight: AppFontWeight.body,
                                letterSpacing: -.45,
                                color: P2PColors.charcoal,
                              ),
                            ),
                            SizedBox(height: 4.h),
                            Text(
                              summary,
                              style: TextStyle(
                                fontSize: 13.sp,
                                fontWeight: AppFontWeight.body,
                                color: P2PColors.secondaryText,
                              ),
                            ),
                            SizedBox(height: 14.h),
                            if (trainer.isBuiltIn == true) ...[
                              const Text('AI-assisted platform coach', style: TextStyle(fontSize: 12, color: Color(0xffc65c00))),
                              if (subscribed && trainerID != null) AskKimbaCard(coachId: trainerID),
                              if (!subscribed) const Text('Subscribe to access Kimba + Your Coach.', style: TextStyle(fontSize: 12)),
                            ],
                            _Membership(
                              subscribed: subscribed,
                              price: price,
                              onBook: () => _openBookingPaywall(trainerID),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                  body: Column(
                    children: [
                      _ProfileTabBar(tabs: _tabs),
                      Expanded(
                        child: TabBarView(
                          controller: _tabs,
                          children: [
                            _OverviewTab(trainer: trainer),
                            const _EmptyTab(Icons.fitness_center, 'No programs to show'),
                            const _EmptyTab(Icons.star_outline, 'No reviews to show'),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              _BottomBar(
                trainer: trainer,
                trainerID: trainerID,
                isSubscribed: subscribed,
              ),
            ],
          ),
        ),
      );
    });
  }
}

class _Portrait extends StatelessWidget {
  const _Portrait({required this.photos});
  final List<String> photos;

  @override
  Widget build(BuildContext context) {
    final fallback = Center(
      child: Icon(Icons.person_outline, size: 68.r, color: P2PColors.secondaryText),
    );
    return SliverAppBar(
      primary: false,
      pinned: true,
      expandedHeight: (238.h).clamp(154.0, 310.0).toDouble(),
      backgroundColor: Colors.transparent,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      leading: Center(
        child: Material(
          color: Colors.white.withValues(alpha: .88),
          shape: const CircleBorder(),
          child: const BackButton(color: P2PColors.charcoal),
        ),
      ),
      flexibleSpace: FlexibleSpaceBar(
        background: ShaderMask(
          blendMode: BlendMode.dstIn,
          shaderCallback: (bounds) => const LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Colors.transparent, Colors.white, Colors.white, Colors.transparent],
            stops: [0, .12, .72, 1],
          ).createShader(bounds),
          child: CoachPortrait(urls: photos, fallback: fallback),
        ),
      ),
    );
  }
}

class _Membership extends StatelessWidget {
  const _Membership({required this.subscribed, required this.price, required this.onBook});
  final bool subscribed;
  final int? price;
  final VoidCallback onBook;

  @override
  Widget build(BuildContext context) {
    final accent = Theme.of(context).colorScheme.primary;
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
      decoration: P2PGlass.pill(radius: 20.r),
      child: Row(
        children: [
          Icon(subscribed ? Icons.check_circle_outline : Icons.person_add_alt_1, color: accent),
          SizedBox(width: 10.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  subscribed ? 'Subscribed' : 'Start training',
                  style: TextStyle(fontSize: 14.sp, fontWeight: AppFontWeight.body),
                ),
                if (price != null)
                  Text(
                    '\$${price!.toStringAsFixed(2)}/mo',
                    style: TextStyle(fontSize: 12.sp, fontWeight: AppFontWeight.body, color: P2PColors.secondaryText),
                  ),
              ],
            ),
          ),
          if (!subscribed)
            _BookingButton(label: 'Book Now', onPressed: onBook),
        ],
      ),
    );
  }
}

class _ProfileTabBar extends StatelessWidget {
  const _ProfileTabBar({required this.tabs});
  final TabController tabs;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: EdgeInsets.symmetric(horizontal: 16.w, vertical: 4.h),
      padding: const EdgeInsets.all(3),
      decoration: P2PGlass.pill(),
      child: TabBar(
        controller: tabs,
        dividerColor: Colors.transparent,
        indicatorSize: TabBarIndicatorSize.tab,
        indicator: P2PAccentPill.decoration(radius: 999),
        labelColor: Colors.white,
        unselectedLabelColor: P2PColors.charcoal,
        labelPadding: const EdgeInsets.symmetric(horizontal: 3),
        labelStyle: TextStyle(fontSize: 12.sp, fontWeight: AppFontWeight.body),
        unselectedLabelStyle: TextStyle(fontSize: 12.sp, fontWeight: AppFontWeight.body),
        tabs: [
          for (final title in const ['Overview', 'Programs', 'Reviews'])
            Tab(child: FittedBox(fit: BoxFit.scaleDown, child: Text(title))),
        ],
      ),
    );
  }
}

class _OverviewTab extends StatelessWidget {
  const _OverviewTab({required this.trainer});
  final TrainerDetailsModel trainer;

  @override
  Widget build(BuildContext context) {
    final bio = trainer.bio?.trim() ?? '';
    final tags = (trainer.trainingStyleTags ?? const <String>[])
        .map((tag) => tag.trim()).where((tag) => tag.isNotEmpty).toSet();
    final credentials = (trainer.certifications ?? const <String>[])
        .map((item) => item.trim()).where((item) => item.isNotEmpty).toSet();
    final bodyStyle = TextStyle(
      fontSize: 13.sp,
      height: 1.5,
      color: const Color(0xFF444650),
      fontWeight: AppFontWeight.body,
    );
    return ListView(
      padding: EdgeInsets.fromLTRB(20.w, 14.h, 20.w, 24.h),
      children: [
        if (bio.isNotEmpty) ...[
          const _SectionTitle('About'),
          Text(bio, style: bodyStyle),
          SizedBox(height: 18.h),
        ],
        if (tags.isNotEmpty) ...[
          const _SectionTitle('Specialties'),
          Wrap(
            spacing: 8.w,
            runSpacing: 8.h,
            children: [
              for (final tag in tags)
                Container(
                  padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 7.h),
                  decoration: P2PGlass.pill(),
                  child: Text(tag, style: bodyStyle),
                ),
            ],
          ),
          SizedBox(height: 18.h),
        ],
        if (credentials.isNotEmpty) ...[
          const _SectionTitle('Credentials'),
          for (final credential in credentials)
            Padding(
              padding: EdgeInsets.only(bottom: 8.h),
              child: Row(
                children: [
                  Icon(Icons.workspace_premium_outlined,
                      size: 18.sp, color: Theme.of(context).colorScheme.primary),
                  SizedBox(width: 8.w),
                  Expanded(child: Text(credential, style: bodyStyle)),
                ],
              ),
            ),
        ],
        if (bio.isEmpty && tags.isEmpty && credentials.isEmpty)
          Text('No profile details yet.', style: bodyStyle),
      ],
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.title);
  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.only(bottom: 6.h),
    child: Text(
      title,
      style: TextStyle(
        fontSize: 15.sp,
        fontWeight: AppFontWeight.body,
        color: P2PColors.charcoal,
      ),
    ),
  );
}

class _EmptyTab extends StatelessWidget {
  const _EmptyTab(this.icon, this.message);
  final IconData icon;
  final String message;

  @override
  Widget build(BuildContext context) => ListView(
    physics: const AlwaysScrollableScrollPhysics(),
    padding: EdgeInsets.all(28.r),
    children: [
      Icon(icon, color: P2PColors.secondaryText, size: 28.sp),
      SizedBox(height: 10.h),
      Text(message, textAlign: TextAlign.center, style: TextStyle(fontSize: 13.sp)),
    ],
  );
}

class _BookingButton extends StatelessWidget {
  const _BookingButton({required this.label, required this.onPressed});
  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: P2PAccentPill.decoration(radius: 999),
    child: TextButton(
      onPressed: onPressed,
      style: TextButton.styleFrom(
        foregroundColor: Colors.white,
        minimumSize: const Size(76, 48),
        padding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 10.h),
        textStyle: TextStyle(fontSize: 13.sp, fontWeight: AppFontWeight.body),
      ),
      child: Text(label, textAlign: TextAlign.center),
    ),
  );
}

class _BottomBar extends StatelessWidget {
  const _BottomBar({
    required this.trainer,
    required this.trainerID,
    required this.isSubscribed,
  });

  final TrainerDetailsModel trainer;
  final String? trainerID;
  final bool isSubscribed;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(16.w, 10.h, 16.w, 12.h),
    child: Row(
      children: [
        Expanded(
          child: _BookingButton(
            label: 'Book Live Session',
            onPressed: () {
              if (isSubscribed) {
                Get.toNamed(AppRoute.subscribeSelectScreen, arguments: trainerID);
              } else {
                _openBookingPaywall(trainerID);
              }
            },
          ),
        ),
        SizedBox(width: 10.w),
        DecoratedBox(
          decoration: P2PGlass.pill(),
          child: IconButton(
            tooltip: 'Message trainer',
            icon: const Icon(Icons.chat_bubble_outline_rounded, size: 21),
            color: P2PColors.charcoal,
            onPressed: () => Get.toNamed(
              AppRoute.chatScreen,
              arguments: ChatScreenArgs(
                displayName: trainer.name ?? 'Trainer',
                trainerId: trainerID ?? '',
                isAnamEnabled: true,
              ),
            ),
          ),
        ),
      ],
    ),
  );
}
