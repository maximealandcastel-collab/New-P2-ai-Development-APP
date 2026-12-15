import 'package:pler_to_pler_app/features/authentication/presentation/screens/onboarding_preview.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/tenant_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/utils/constants/app_colors.dart';
import 'package:pler_to_pler_app/features/paywall/controllers/paywall_controller.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';

class PaywallScreen extends StatefulWidget {
  const PaywallScreen({super.key});

  @override
  State<PaywallScreen> createState() => _PaywallScreenState();
}

class _PaywallScreenState extends State<PaywallScreen> {
  final controller = Get.find<PaywallController>();
  final _plansKey = GlobalKey();
  final _checkoutKey = GlobalKey();
  static const _ink = Color(0xFF191818);
  static const _muted = Color(0xFF595554);
  static const _orange = Color(0xFFDF5B00);
  static const _shadow = BoxShadow(
    color: Color(0x12A74E18),
    offset: Offset(0, 4),
    blurRadius: 13,
  );

  @override
  void initState() {
    super.initState();
    controller.configureDestination(Get.arguments);
  }

  void _show(GlobalKey section) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final target = section.currentContext;
      if (target != null) {
        Scrollable.ensureVisible(
          target,
          duration: const Duration(milliseconds: 320),
          curve: Curves.easeOutCubic,
          alignment: section == _plansKey ? .04 : .65,
        );
      }
    });
  }

  bool _previewOpen = false;

  bool _tryPreview(String value) {
    if (_previewOpen) return true;
    if (!OnboardingPreview.matches(value)) return false;
    _previewOpen = true;
    FocusScope.of(context).unfocus();
    controller.accessCodeController.clear();
    controller.accessCodeError.value = '';
    Navigator.of(context)
        .push<void>(
          MaterialPageRoute(builder: (_) => const OnboardingPreview()),
        )
        .whenComplete(() => _previewOpen = false);
    return true;
  }

  void _unlock() {
    if (!_tryPreview(controller.accessCodeController.text) &&
        !controller.accessCodeLoading.value &&
        !controller.purchaseLoading.value) {
      controller.redeemAccessCode();
    }
  }

  void _trainerSignup() {
    controller.openTrainerSignup();
    _show(_plansKey);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 560),
            child: Column(
              children: [
                _header(context),
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(12, 4, 12, 28),
                    child: Column(
                      children: [
                        _hero(context),
                        const SizedBox(height: 10),
                        _stats(context),
                        const SizedBox(height: 13),
                        KeyedSubtree(
                          key: _plansKey,
                          child: _billingToggle(context),
                        ),
                        const SizedBox(height: 12),
                        _tier(
                          0,
                          'Self-Guided',
                          'Build your own rhythm',
                          'A flexible starting point with your AI plan and workout library.',
                        ),
                        const SizedBox(height: 14),
                        _tier(
                          1,
                          'Personal Trainer',
                          'Your plan, built around you',
                          'Personal training, progress tracking, and accountability.',
                        ),
                        const SizedBox(height: 11),
                        _tier(
                          2,
                          'Elite Coaching',
                          'The complete transformation',
                          'Everything in Personal Trainer plus dedicated nutrition coaching.',
                        ),
                        if (controller.isPreSignup) ...[
                          const SizedBox(height: 14),
                          _trainerBanner(context),
                        ],
                        const SizedBox(height: 16),
                        KeyedSubtree(key: _checkoutKey, child: _cta(context)),
                        const SizedBox(height: 16),
                        _trainerProof(context),
                        const SizedBox(height: 20),
                        _accessCode(context),
                        const SizedBox(height: 16),
                        _reassurance(context),
                        Obx(
                          () => TextButton(
                            onPressed: controller.purchaseLoading.value
                                ? null
                                : controller.restorePurchases,
                            child: const Text('Restore Purchases'),
                          ),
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
    );
  }

  Color _accent(BuildContext context) => TenantBrandService.to.isWhiteLabeled
      ? BrandColors.of(context).dark
      : _orange;

  Widget _header(BuildContext context) {
    final tenant = TenantBrandService.to;
    final accent = _accent(context);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      child: Row(
        children: [
          DecoratedBox(
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: Colors.white,
              boxShadow: [_shadow],
            ),
            child: IconButton(
              tooltip: 'Close paywall',
              onPressed: controller.closePaywall,
              icon: const Icon(Icons.arrow_back_rounded, size: 21, color: _ink),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Row(
                children: [
                  SizedBox.square(
                    dimension: 33,
                    child: ClipOval(
                      child: tenant.isWhiteLabeled
                          ? TenantImage(
                              tenant.logoAssetPath ??
                                  'assets/images/app_logo.png',
                            )
                          : const _Photo(Rect.fromLTWH(224, 14, 112, 112)),
                    ),
                  ),
                  const SizedBox(width: 7),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        tenant.displayName,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w900,
                          color: _ink,
                        ),
                      ),
                      if (!tenant.isWhiteLabeled)
                        Text(
                          'TECH AI',
                          style: TextStyle(
                            color: accent,
                            fontSize: 9,
                            letterSpacing: 1.2,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          if (controller.isPreSignup) ...[
            const SizedBox(width: 8),
            Flexible(
              child: OutlinedButton(
                onPressed: _trainerSignup,
                style: OutlinedButton.styleFrom(
                  foregroundColor: accent,
                  side: BorderSide(color: accent),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  shape: const StadiumBorder(),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.person_add_alt_1_rounded, size: 16),
                    SizedBox(width: 5),
                    Flexible(
                      child: Text(
                        'Sign up as a trainer',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 11,
                          height: 1.1,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _hero(BuildContext context) {
    final accent = _accent(context);
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(23),
        border: Border.all(color: const Color(0xFFFBE5D6)),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFFFAF6), Color(0xFFFFEADA), Color(0xFFFFDCBB)],
        ),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final width = constraints.maxWidth;
          final large =
              MediaQuery.textScalerOf(context).scale(14) > 17 || width < 320;
          final intro = Text(
            'Get matched with a certified personal trainer and an AI plan that adapts to your goals, schedule, and progress.',
            style: TextStyle(
              fontSize: (width * .0305).clamp(11.5, 14.0).toDouble(),
              height: 1.25,
              fontWeight: FontWeight.w600,
              color: _muted,
            ),
          );
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Stack(
                children: [
                  Positioned(
                    right: 0,
                    top: 0,
                    width: width * .45,
                    height: width * .55,
                    child: ShaderMask(
                      blendMode: BlendMode.dstIn,
                      shaderCallback: (rect) => const LinearGradient(
                        begin: Alignment.centerLeft,
                        end: Alignment.centerRight,
                        colors: [Colors.transparent, Colors.white],
                        stops: [0, .14],
                      ).createShader(rect),
                      child: ShaderMask(
                        blendMode: BlendMode.dstIn,
                        shaderCallback: (rect) => const LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [Colors.white, Colors.transparent],
                          stops: [.92, 1],
                        ).createShader(rect),
                        child: const _Photo(Rect.fromLTRB(716, 159, 1265, 829)),
                      ),
                    ),
                  ),
                  Container(
                    width: width * .56,
                    constraints: BoxConstraints(minHeight: width * .55),
                    padding: EdgeInsets.only(
                      left: width * .035,
                      top: width * .037,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(30),
                              boxShadow: const [_shadow],
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  Icons.auto_awesome_rounded,
                                  color: accent,
                                  size: 14,
                                ),
                                const SizedBox(width: 5),
                                Text(
                                  'TRAIN SMARTER. GET RESULTS.',
                                  style: TextStyle(
                                    fontSize: 10,
                                    letterSpacing: .7,
                                    color: accent,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        SizedBox(height: width * .022),
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text.rich(
                            TextSpan(
                              children: [
                                const TextSpan(
                                  text: 'Your coach.\nYour plan.\n',
                                ),
                                TextSpan(
                                  text: 'Your growth.',
                                  style: TextStyle(color: accent),
                                ),
                              ],
                            ),
                            style: TextStyle(
                              fontSize: width * .084,
                              height: 1.01,
                              letterSpacing: -.9,
                              fontWeight: FontWeight.w900,
                              color: _ink,
                            ),
                          ),
                        ),
                        if (!large) ...[SizedBox(height: width * .032), intro],
                      ],
                    ),
                  ),
                ],
              ),
              if (large)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 4, 12, 3),
                  child: intro,
                ),
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: () => _show(_plansKey),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(12, 4, 12, 13),
                    child: Row(
                      children: [
                        _faces(width * (large ? .112 : .149)),
                        Container(
                          height: 40,
                          width: 1,
                          margin: const EdgeInsets.symmetric(horizontal: 11),
                          color: accent,
                        ),
                        Expanded(
                          child: Text.rich(
                            TextSpan(
                              children: [
                                TextSpan(
                                  text: '3 ',
                                  style: TextStyle(color: accent),
                                ),
                                const TextSpan(
                                  text:
                                      'trainers near your goals are ready to match this week',
                                ),
                              ],
                            ),
                            style: TextStyle(
                              color: _ink,
                              fontWeight: FontWeight.w800,
                              height: 1.15,
                              fontSize: (width * .033)
                                  .clamp(12.0, 16.0)
                                  .toDouble(),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        const CircleAvatar(
                          radius: 17,
                          backgroundColor: _ink,
                          child: Icon(
                            Icons.arrow_forward_rounded,
                            color: Colors.white,
                            size: 19,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _faces(double size) {
    const faces = [
      Rect.fromLTWH(84, 837, 169, 169),
      Rect.fromLTWH(262, 837, 169, 169),
      Rect.fromLTWH(432, 837, 169, 169),
    ];
    return SizedBox(
      width: size * 2.76,
      height: size,
      child: Stack(
        children: [
          for (int i = 2; i >= 0; i--)
            Positioned(
              left: i * size * .88,
              child: Container(
                width: size,
                height: size,
                padding: const EdgeInsets.all(2),
                decoration: const BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white,
                  boxShadow: [_shadow],
                ),
                child: ClipOval(child: _Photo(faces[i])),
              ),
            ),
        ],
      ),
    );
  }

  Widget _stats(BuildContext context) {
    const metrics = [
      (Icons.star_rounded, '4.9', 'average trainer\nrating'),
      (Icons.trending_up_rounded, '92%', 'hit their 90-day\ngoal'),
      (Icons.bolt_rounded, '<2hr', 'trainer response\ntime'),
    ];
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final metric in metrics)
            Expanded(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 3),
                padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 3),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: const [_shadow],
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      metric.$1,
                      color: BrandColors.of(context).primary,
                      size: 19,
                    ),
                    Text(
                      metric.$2,
                      style: const TextStyle(
                        color: _ink,
                        fontWeight: FontWeight.w900,
                        fontSize: 20,
                      ),
                    ),
                    Text(
                      metric.$3,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: _muted,
                        fontSize: 10.5,
                        height: 1.16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _billingToggle(BuildContext context) {
    final colors = BrandColors.of(context);
    return Obx(() {
      final annual = controller.selectedPlan.value == 'annual';
      return Container(
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(
          color: colors.soft,
          border: Border.all(color: colors.border),
          borderRadius: BorderRadius.circular(32),
        ),
        child: Row(
          children: [
            for (final yearly in [false, true])
              Expanded(
                child: Semantics(
                  selected: yearly == annual,
                  button: true,
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: controller.purchaseLoading.value
                        ? null
                        : () => controller.selectPlan(
                            yearly ? 'annual' : 'monthly',
                          ),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      constraints: const BoxConstraints(minHeight: 39),
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(29),
                        gradient: yearly == annual
                            ? LinearGradient(colors: [_ink, colors.primary])
                            : null,
                      ),
                      child: Text(
                        yearly ? 'Annual' : '3 Months',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: yearly == annual ? Colors.white : _muted,
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      );
    });
  }

  Widget _tier(int index, String title, String eyebrow, String description) {
    final accent = _accent(context);
    final free = index == 0;
    final featured = index == 1;
    return Obx(() {
      final selected = controller.selectedTier.value == index;
      final annual = controller.selectedPlan.value == 'annual';
      final price = free ? 'Free' : controller.priceForTier(index);
      final period = annual ? 'year' : '3 months';
      final priceText = free || price == 'Price unavailable'
          ? price
          : '$price /\n$period';
      return Semantics(
        button: true,
        selected: selected,
        child: GestureDetector(
          onTap: controller.purchaseLoading.value
              ? null
              : () {
                  controller.selectedTier.value = index;
                  _show(_checkoutKey);
                },
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              AnimatedContainer(
                duration: const Duration(milliseconds: 160),
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  color: selected ? const Color(0xFFFFFAF6) : Colors.white,
                  border: Border.all(
                    color: selected ? accent : const Color(0xFFF5E7DE),
                    width: 1.2,
                  ),
                  borderRadius: BorderRadius.circular(17),
                  boxShadow: const [_shadow],
                ),
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final compact =
                        constraints.maxWidth < 330 ||
                        MediaQuery.textScalerOf(context).scale(14) > 17 ||
                        price.length > 12;
                    final cost = Text(
                      priceText,
                      style: TextStyle(
                        color: free ? _ink : accent,
                        fontSize: price == 'Price unavailable' ? 12 : 15,
                        height: 1.1,
                        fontWeight: FontWeight.w900,
                      ),
                    );
                    final photoWidth = constraints.maxWidth * .26;
                    return Stack(
                      children: [
                        if (!free)
                          Positioned(
                            left: 0,
                            top: 0,
                            bottom: compact ? null : 0,
                            height: compact ? photoWidth : null,
                            width: photoWidth,
                            child: ClipRRect(
                              borderRadius: BorderRadius.only(
                                bottomLeft: Radius.circular(compact ? 16 : 0),
                              ),
                              child: ShaderMask(
                                blendMode: BlendMode.dstIn,
                                shaderCallback: (rect) => const LinearGradient(
                                  colors: [Colors.white, Colors.transparent],
                                  stops: [.70, 1],
                                ).createShader(rect),
                                child: _Photo(
                                  featured
                                      ? const Rect.fromLTRB(49, 1885, 347, 2059)
                                      : const Rect.fromLTRB(
                                          46,
                                          2116,
                                          310,
                                          2331,
                                        ),
                                ),
                              ),
                            ),
                          ),
                        Padding(
                          padding: EdgeInsets.fromLTRB(
                            free ? 12 : photoWidth + 5,
                            featured ? 17 : 11,
                            8,
                            11,
                          ),
                          child: Row(
                            children: [
                              if (free) ...[
                                CircleAvatar(
                                  radius: 17,
                                  backgroundColor: BrandColors.of(context).soft,
                                  child: Icon(
                                    Icons.fitness_center_rounded,
                                    color: accent,
                                    size: 19,
                                  ),
                                ),
                                const SizedBox(width: 10),
                              ],
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      eyebrow.toUpperCase(),
                                      style: TextStyle(
                                        fontSize: 9,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: .35,
                                        color: featured ? accent : _muted,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      title,
                                      style: const TextStyle(
                                        color: _ink,
                                        fontSize: 16,
                                        height: 1.12,
                                        fontWeight: FontWeight.w900,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      description,
                                      style: TextStyle(
                                        color: _muted,
                                        fontSize: free ? 12 : 10.5,
                                        height: 1.22,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                    if (compact) ...[
                                      const SizedBox(height: 6),
                                      cost,
                                    ],
                                  ],
                                ),
                              ),
                              if (!compact)
                                Container(
                                  constraints: BoxConstraints(
                                    maxWidth: constraints.maxWidth * .28,
                                  ),
                                  margin: const EdgeInsets.only(left: 6),
                                  padding: const EdgeInsets.only(left: 9),
                                  decoration: free
                                      ? null
                                      : const BoxDecoration(
                                          border: Border(
                                            left: BorderSide(
                                              color: Color(0xFFEAD8CB),
                                            ),
                                          ),
                                        ),
                                  child: cost,
                                ),
                              const SizedBox(width: 3),
                              Icon(
                                selected
                                    ? Icons.check_circle_rounded
                                    : Icons.chevron_right_rounded,
                                color: selected ? accent : _muted,
                                size: 18,
                              ),
                            ],
                          ),
                        ),
                      ],
                    );
                  },
                ),
              ),
              if (featured)
                Positioned(
                  top: -8,
                  left: 13,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      vertical: 4,
                      horizontal: 8,
                    ),
                    decoration: BoxDecoration(
                      color: accent,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: MediaQuery.withClampedTextScaling(
                      maxScaleFactor: 1.3,
                      child: const Row(
                        children: [
                          Icon(
                            Icons.local_fire_department_rounded,
                            size: 12,
                            color: Colors.white,
                          ),
                          SizedBox(width: 3),
                          Text(
                            'MOST CHOSEN',
                            style: TextStyle(
                              fontSize: 8,
                              letterSpacing: .3,
                              fontWeight: FontWeight.w800,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      );
    });
  }

  Widget _trainerBanner(BuildContext context) {
    final colors = BrandColors.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [colors.primary, colors.dark],
        ),
        borderRadius: BorderRadius.circular(19),
        boxShadow: const [_shadow],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: _trainerSignup,
          borderRadius: BorderRadius.circular(19),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 12),
            child: Row(
              children: [
                const Icon(
                  Icons.person_add_alt_1_rounded,
                  size: 27,
                  color: Colors.white,
                ),
                Container(
                  width: 1,
                  height: 40,
                  margin: const EdgeInsets.symmetric(horizontal: 10),
                  color: Colors.white60,
                ),
                Expanded(
                  flex: 3,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Become a ${TenantBrandService.to.isWhiteLabeled ? TenantBrandService.to.displayName : 'P2P'} Trainer',
                        style: const TextStyle(
                          fontSize: 15,
                          height: 1.1,
                          fontWeight: FontWeight.w900,
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Grow your business. Get clients. Be part of a next-gen fitness platform.',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 10.5,
                          height: 1.25,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 7),
                Flexible(
                  flex: 2,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(24),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Flexible(
                          child: Text(
                            'Sign Up Today',
                            style: TextStyle(
                              color: colors.dark,
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        Icon(
                          Icons.arrow_forward_rounded,
                          color: colors.dark,
                          size: 14,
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
    );
  }

  Widget _cta(BuildContext context) {
    return Obx(() {
      final tier = controller.selectedTier.value;
      final annual = controller.selectedPlan.value == 'annual';
      final hasPromo = controller.hasPromo;
      // When a promo is applied, the price shown must be the real Apple
      // price of the product it maps to — never the base plan's price —
      // since that promo product is what will actually be purchased.
      final ptPrice = hasPromo && controller.promoDisplayPriceStr.isNotEmpty
          ? controller.promoDisplayPriceStr
          : (annual
                ? '${controller.annualPriceStr.value}\u00a0/\u00a0year'
                : '${controller.monthlyPriceStr.value}\u00a0/\u00a03\u00a0Months');
      final ecPrice =
          '${controller.priceForTier(2)}\u00a0/\u00a0${annual ? 'year' : '3\u00a0Months'}';
      final String ctaText;
      if (tier == 0) {
        ctaText = 'Continue Self-Guided';
      } else if (tier == 1) {
        ctaText = hasPromo
            ? 'Redeem code — $ptPrice'
            : 'Start with Personal Trainer — $ptPrice';
      } else {
        ctaText = 'Start Elite Coaching — $ecPrice';
      }

      return Column(
        children: [
          if (controller.purchaseError.value.isNotEmpty)
            Container(
              width: double.infinity,
              margin: EdgeInsets.only(bottom: 10),
              padding: EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFFFE8E4),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                controller.purchaseError.value,
                style: TextStyle(
                  color: AppColors.error,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
                textAlign: TextAlign.center,
              ),
            ),
          SizedBox(
            width: double.infinity,

            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    BrandColors.of(context).primary,
                    BrandColors.of(context).dark,
                  ],
                ),
                borderRadius: BorderRadius.circular(48),
                boxShadow: [
                  BoxShadow(
                    color: BrandColors.of(
                      context,
                    ).primary.withValues(alpha: .14),
                    blurRadius: 12,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Material(
                color: Colors.transparent,
                child: InkWell(
                  borderRadius: BorderRadius.circular(48),
                  onTap:
                      controller.purchaseLoading.value ||
                          (tier != 0 && !controller.canBuySelectedTier)
                      ? null
                      : () {
                          if (tier == 0) {
                            controller.continueSelfGuided();
                          } else {
                            controller.upgradeNow();
                          }
                        },
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 14,
                    ),
                    child: controller.purchaseLoading.value
                        ? const Center(
                            child: SizedBox.square(
                              dimension: 23,
                              child: CircularProgressIndicator(
                                color: Colors.white,
                                strokeWidth: 2.5,
                              ),
                            ),
                          )
                        : Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              const Icon(
                                Icons.fitness_center_rounded,
                                color: Colors.white,
                                size: 21,
                              ),
                              Container(
                                width: 1,
                                height: 24,
                                color: Colors.white70,
                                margin: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                ),
                              ),
                              Expanded(
                                child: Text(
                                  ctaText,
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 12.5,
                                    letterSpacing: -.15,
                                    fontWeight: AppFontWeight.display,
                                  ),
                                ),
                              ),
                              SizedBox(width: 8),
                              Icon(
                                Icons.arrow_forward_rounded,
                                color: Colors.white,
                                size: 18,
                              ),
                            ],
                          ),
                  ),
                ),
              ),
            ),
          ),
          SizedBox(height: 10),
          Text(
            tier == 0
                ? 'No subscription is purchased for self-guided access.'
                : 'Auto-renews ${annual ? 'annually' : 'every 3 months'}. Manage or cancel in your store account.',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: _muted,
              fontSize: 11,
              fontWeight: FontWeight.w600,
            ),
          ),
          SizedBox(height: 7),
          Wrap(
            alignment: WrapAlignment.center,
            children: [
              Text(
                'By continuing, you agree to our ',
                style: TextStyle(color: _muted, fontSize: 12),
              ),
              GestureDetector(
                onTap: () async {
                  final opened = await launchUrl(
                    Uri.parse(ApiUrls.termsOfService),
                    mode: LaunchMode.externalApplication,
                  );
                  if (!opened) {
                    Get.snackbar(
                      'Unable to open link',
                      'Please try again in a moment.',
                      snackPosition: SnackPosition.BOTTOM,
                    );
                  }
                },
                child: Text(
                  'Terms of Service',
                  style: TextStyle(
                    color: _accent(context),
                    decoration: TextDecoration.underline,
                    decorationColor: _accent(context),
                    fontSize: 12,
                    fontWeight: AppFontWeight.display,
                  ),
                ),
              ),
            ],
          ),
        ],
      );
    });
  }

  Widget _trainerProof(BuildContext context) {
    final accent = _accent(context);
    final colors = BrandColors.of(context);
    final stacked =
        MediaQuery.textScalerOf(context).scale(14) > 17 ||
        MediaQuery.sizeOf(context).width < 345;
    final availability = Text.rich(
      TextSpan(
        children: [
          TextSpan(
            text: '3 trainers ',
            style: TextStyle(color: accent),
          ),
          const TextSpan(
            text: 'near your goals are available to match this week.',
          ),
        ],
      ),
      style: const TextStyle(
        fontSize: 14,
        height: 1.24,
        fontWeight: FontWeight.w800,
        color: _ink,
      ),
    );
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 17),
      decoration: BoxDecoration(
        color: Color.alphaBlend(
          colors.primary.withValues(alpha: .075),
          Colors.white,
        ),
        border: Border.all(color: colors.primary.withValues(alpha: .18)),
        borderRadius: BorderRadius.circular(19),
        boxShadow: const [_shadow],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (stacked) ...[
            _faces(48),
            const SizedBox(height: 10),
            availability,
          ] else
            Row(
              children: [
                _faces(52),
                Container(
                  height: 51,
                  width: 1,
                  color: accent,
                  margin: const EdgeInsets.symmetric(horizontal: 15),
                ),
                Expanded(child: availability),
              ],
            ),
          const SizedBox(height: 17),
          const Text(
            '“Most clients see their first real strength jump inside three weeks — that is when the plan starts fitting them instead of the other way around.”',
            style: TextStyle(
              color: _ink,
              fontSize: 16.5,
              height: 1.23,
              fontStyle: FontStyle.italic,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 17),
          if (stacked)
            Column(
              children: [
                for (final item in _credentials)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      children: [
                        Expanded(child: _metricValue(item.$1, accent)),
                        const SizedBox(width: 10),
                        Expanded(child: _metricLabel(item.$2)),
                      ],
                    ),
                  ),
              ],
            )
          else
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final item in _credentials) ...[
                    if (item != _credentials.first)
                      const VerticalDivider(
                        width: 24,
                        thickness: 1,
                        color: Color(0xFFE9D1C1),
                      ),
                    Expanded(
                      flex: item.$1 == 'NASM / ACE' ? 13 : 10,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            child: _metricValue(item.$1, accent),
                          ),
                          const SizedBox(height: 3),
                          _metricLabel(item.$2),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }

  static const _credentials = [
    ('6 yrs', 'avg. experience'),
    ('NASM / ACE', 'certified'),
    ('500+', 'clients coached'),
  ];

  Widget _metricValue(String value, Color color) => Text(
    value,
    style: TextStyle(
      color: color,
      fontWeight: FontWeight.w900,
      fontSize: 17,
      height: 1.1,
    ),
  );
  Widget _metricLabel(String label) => Text(
    label,
    style: const TextStyle(
      color: _muted,
      fontWeight: FontWeight.w700,
      fontSize: 11.5,
      height: 1.18,
    ),
  );

  Widget _accessCode(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(17),
        border: Border.all(color: const Color(0xFFF1E3DA)),
        boxShadow: [
          BoxShadow(
            color: const Color(0x18000000),
            blurRadius: 15,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 43,
                height: 43,
                decoration: BoxDecoration(
                  color: BrandColors.of(context).soft,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  Icons.vpn_key_rounded,
                  color: BrandColors.of(context).dark,
                  size: 19,
                ),
              ),
              SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Already have access?',
                      style: TextStyle(
                        color: _ink,
                        fontSize: 16,
                        fontWeight: AppFontWeight.display,
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Enter your access code to unlock your plan.',
                      style: TextStyle(
                        color: _muted,
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 14),
          Obx(
            () => controller.hasPromo
                ? Container(
                    width: double.infinity,
                    margin: EdgeInsets.only(bottom: 10),
                    padding: EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                    decoration: BoxDecoration(
                      color: BrandColors.of(context).soft,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: BrandColors.of(context).light),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.local_offer_rounded,
                          color: BrandColors.of(context).dark,
                          size: 15,
                        ),
                        SizedBox(width: 7),
                        Expanded(
                          child: Text(
                            controller.promoPlanLabel.value.isNotEmpty
                                ? '${controller.promoPlanLabel.value} applied — complete your purchase above.'
                                : 'Code applied — complete your purchase above.',
                            style: TextStyle(
                              color: _ink,
                              fontSize: 11.5,
                              fontWeight: AppFontWeight.section,
                            ),
                          ),
                        ),
                        GestureDetector(
                          onTap: controller.removePromoCode,
                          child: Text(
                            'Remove',
                            style: TextStyle(
                              color: BrandColors.of(context).dark,
                              fontSize: 11,
                              fontWeight: AppFontWeight.display,
                            ),
                          ),
                        ),
                      ],
                    ),
                  )
                : const SizedBox.shrink(),
          ),
          TextField(
            controller: controller.accessCodeController,
            onChanged: _tryPreview,
            onSubmitted: (_) => _unlock(),
            textCapitalization: TextCapitalization.characters,
            autocorrect: false,
            enableSuggestions: false,
            textInputAction: TextInputAction.done,
            style: const TextStyle(
              color: _ink,
              fontSize: 14,
              fontWeight: FontWeight.w600,
            ),
            decoration: InputDecoration(
              prefixIcon: const Icon(
                Icons.document_scanner_outlined,
                color: _muted,
                size: 20,
              ),
              hintText: 'Enter access code',
              hintStyle: const TextStyle(
                color: Color(0xFF757575),
                fontSize: 13,
                fontWeight: FontWeight.w500,
              ),
              filled: true,
              fillColor: const Color(0xFFFAFAFA),
              contentPadding: const EdgeInsets.symmetric(
                vertical: 13,
                horizontal: 14,
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: Color(0xFFBFBFBF)),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide(color: _accent(context), width: 1.5),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Obx(
            () => SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: _ink,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  minimumSize: const Size.fromHeight(46),
                  padding: const EdgeInsets.symmetric(
                    vertical: 12,
                    horizontal: 14,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(13),
                  ),
                ),
                onPressed:
                    controller.accessCodeLoading.value ||
                        controller.purchaseLoading.value
                    ? null
                    : () {
                        FocusScope.of(context).unfocus();
                        _unlock();
                      },
                child: controller.accessCodeLoading.value
                    ? const SizedBox.square(
                        dimension: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Flexible(
                            child: Text(
                              'Unlock Plan',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                          SizedBox(width: 7),
                          Icon(Icons.arrow_forward_rounded, size: 19),
                        ],
                      ),
              ),
            ),
          ),
          Obx(
            () => controller.accessCodeError.value.isNotEmpty
                ? Padding(
                    padding: EdgeInsets.only(top: 8),
                    child: Text(
                      controller.accessCodeError.value,
                      style: TextStyle(
                        color: AppColors.error,
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  )
                : const SizedBox.shrink(),
          ),
        ],
      ),
    );
  }

  Widget _reassurance(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        _footerItem(context, Icons.lock_outline_rounded, 'Secure payment'),
        SizedBox(width: 13),
        _footerItem(context, Icons.autorenew_rounded, 'Cancel anytime'),
        SizedBox(width: 13),
        _footerItem(
          context,
          Icons.people_outline_rounded,
          'Trusted by members',
        ),
      ],
    );
  }

  Widget _footerItem(BuildContext context, IconData icon, String label) =>
      Flexible(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, color: const Color(0xFF9C8D84), size: 13),
            SizedBox(width: 4),
            Flexible(
              child: Text(
                label,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: const Color(0xFF9C8D84),
                  fontSize: 9.5,
                  fontWeight: AppFontWeight.section,
                ),
              ),
            ),
          ],
        ),
      );
}

// Source rectangles use the original 1284 × 2666 artwork. Clip before fitting
// so only the requested photograph can appear at any device aspect ratio.
class _Photo extends StatelessWidget {
  const _Photo(this.region);
  final Rect region;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: FittedBox(
        fit: BoxFit.cover,
        clipBehavior: Clip.hardEdge,
        child: SizedBox.fromSize(
          size: region.size,
          child: Stack(
            clipBehavior: Clip.hardEdge,
            children: [
              Positioned(
                left: -region.left,
                top: -region.top,
                width: 1284,
                height: 2666,
                child: Image.asset(
                  'assets/images/paywall_photography.jpg',
                  fit: BoxFit.fill,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
