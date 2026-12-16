import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';

class SmarterCareScreen extends StatelessWidget {
  const SmarterCareScreen({super.key});

  // All 10 clinical preview images bundled as assets
  static const List<String> _clinicalPreviews = [
    'assets/images/clinical/clinical_01.jpeg',
    'assets/images/clinical/clinical_02.jpeg',
    'assets/images/clinical/clinical_03.jpeg',
    'assets/images/clinical/clinical_04.jpeg',
    'assets/images/clinical/clinical_05.jpeg',
    'assets/images/clinical/clinical_06.jpeg',
    'assets/images/clinical/clinical_07.jpeg',
    'assets/images/clinical/clinical_08.jpeg',
    'assets/images/clinical/clinical_09.jpeg',
    'assets/images/clinical/clinical_10.jpeg',
  ];

  @override
  Widget build(BuildContext context) {
    // Keep the authored light/bold contrast on the chooser only. Larger
    // text still reflows, and the separate clinical sheet uses system settings.
    return MediaQuery(
      data: MediaQuery.of(context).copyWith(boldText: false),
      child: _buildChooser(context),
    );
  }

  Widget _buildChooser(BuildContext context) {
    final accent = BrandColors.of(context).primary;
    const paper = Color(0xFFFFFCFB);
    final largeText = MediaQuery.textScalerOf(context).scale(16) > 18;
    final headline = Text.rich(
      TextSpan(children: [
        const TextSpan(text: 'Smarter Care'),
        TextSpan(
          text: '.',
          style: TextStyle(color: accent, fontWeight: FontWeight.w700),
        ),
        const TextSpan(
          text: '\nEffortless',
          style: TextStyle(fontWeight: FontWeight.w700),
        ),
        const TextSpan(text: ' Workflow'),
      ]),
      softWrap: largeText,
      style: TextStyle(
        inherit: false,
        fontFamily: 'P2PIntro',
        color: const Color(0xFF090A10),
        fontSize: 28.5.w,
        fontWeight: FontWeight.w300,
        height: 1.13,
        letterSpacing: -0.95.w,
      ),
    );
    final description = Text(
      'Get AI-guided plans, track progress, and\nstay connected to experts all in one platform.',
      softWrap: largeText,
      style: TextStyle(
        inherit: false,
        fontFamily: 'P2PIntro',
        color: const Color(0xFF63646C),
        fontSize: 13.5.w,
        letterSpacing: 0.1.w,
        fontWeight: FontWeight.w400,
        height: 1.45,
      ),
    );
    final topInset = MediaQuery.paddingOf(context).top;
    return Scaffold(
      backgroundColor: paper,
      body: Stack(
        children: [
          // ── Orange gradient blob at the top ─────────────────────
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: 334.h,
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: const Alignment(0, -0.54),
                  radius: 0.75,
                  colors: [
                    accent,
                    Color.lerp(accent, paper, 0.32)!,
                    Color.lerp(accent, paper, 0.66)!,
                    paper,
                  ],
                  stops: const [0, 0.22, 0.6, 1],
                ),
              ),
            ),
          ),
          SafeArea(
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(24.w, 0, 24.w, 32.h),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(height: (208.h - topInset).clamp(0.0, 208.h).toDouble()),
                  Padding(
                    padding: EdgeInsets.symmetric(horizontal: 2.w),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (largeText)
                          headline
                        else
                          SizedBox(
                            width: 248.w,
                            child: FittedBox(
                              fit: BoxFit.fitWidth,
                              alignment: Alignment.centerLeft,
                              child: headline,
                            ),
                          ),
                        SizedBox(height: 15.h),
                        if (largeText)
                          description
                        else
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            alignment: Alignment.centerLeft,
                            child: description,
                          ),
                      ],
                    ),
                  ),
                  SizedBox(height: 49.h),
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(
                          child: _ChoiceCard(
                            title: 'Fitness',
                            subtitle: 'Personal workouts,\ntrainer sessions,\nplans & more',
                            onTap: () => Get.offAllNamed(AppRoute.loginScreen),
                          ),
                        ),
                        SizedBox(width: 14.w),
                        Expanded(
                          child: _ChoiceCard(
                            title: 'Clinical',
                            subtitle: 'Patient intake,\nscanning, AI rehab\nplans, clinician tools',
                            isComingSoon: true,
                            onTap: () => _showClinicalPreview(context),
                          ),
                        ),
                      ],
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

  void _showClinicalPreview(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const _ClinicalPreviewSheet(),
    );
  }
}

// ── Choice card ──────────────────────────────────────────────────────────────
class _ChoiceCard extends StatelessWidget {
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final bool isComingSoon;

  const _ChoiceCard({
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.isComingSoon = false,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        constraints: BoxConstraints(minHeight: 196.w),
        padding: EdgeInsets.all(16.w),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFEFD),
          border: Border.all(color: const Color(0xFFECE7E3), width: 0.7),
          borderRadius: BorderRadius.circular(18.w),
          boxShadow: [
            BoxShadow(
              color: const Color(0x0E53331E),
              blurRadius: 22.w,
              offset: Offset(0, 14.w),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Image.asset(
              'assets/images/logo.png',
              width: 55.w,
              height: 55.w,
              fit: BoxFit.contain,
              filterQuality: FilterQuality.high,
              excludeFromSemantics: true,
            ),
            SizedBox(height: 9.w),
            Text(
              title,
              style: TextStyle(
                inherit: false,
                fontFamily: 'P2PIntro',
                color: const Color(0xFF090A10),
                fontSize: 16.w,
                letterSpacing: -0.45.w,
                height: 1.2,
                fontWeight: FontWeight.w400,
              ),
            ),
            SizedBox(height: 6.w),
            Text(
              subtitle,
              style: TextStyle(
                inherit: false,
                fontFamily: 'P2PIntro',
                color: const Color(0xFF595A62),
                fontSize: 12.w,
                height: 1.27,
                fontWeight: FontWeight.w400,
              ),
            ),
            const Spacer(),
            SizedBox(height: 10.w),
            if (isComingSoon)
              Container(
                padding: EdgeInsets.symmetric(horizontal: 11.w, vertical: 6.w),
                decoration: BoxDecoration(
                  color: BrandColors.of(context).primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(24.w),
                ),
                child: Text(
                  'Coming Soon',
                  style: TextStyle(
                    inherit: false,
                    fontFamily: 'P2PIntro',
                    color: BrandColors.of(context).dark,
                    fontSize: 11.w,
                    height: 1.2,
                    fontWeight: FontWeight.w400,
                  ),
                ),
              )
            else
              Align(
                alignment: Alignment.centerRight,
                child: Icon(Icons.east, size: 20.w, color: const Color(0xFF101016)),
              ),
          ],
        ),
      ),
    );
  }
}

// ── Clinical preview bottom sheet ────────────────────────────────────────────
class _ClinicalPreviewSheet extends StatefulWidget {
  const _ClinicalPreviewSheet();

  @override
  State<_ClinicalPreviewSheet> createState() => _ClinicalPreviewSheetState();
}

class _ClinicalPreviewSheetState extends State<_ClinicalPreviewSheet> {
  int _currentPage = 0;
  final _controller = PageController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final images = SmarterCareScreen._clinicalPreviews;
    return Container(
      height: MediaQuery.of(context).size.height * 0.88,
      decoration: BoxDecoration(
        color: const Color(0xFF0D0D0D),
        borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
      ),
      child: Column(
        children: [
          // ── Handle ──────────────────────────────────────────────
          SizedBox(height: 12.h),
          Center(
            child: Container(
              width: 40.w,
              height: 4.h,
              decoration: BoxDecoration(
                color: Colors.grey.shade700,
                borderRadius: BorderRadius.circular(99.r),
              ),
            ),
          ),
          SizedBox(height: 16.h),

          // ── Header ──────────────────────────────────────────────
          Padding(
            padding: EdgeInsets.symmetric(horizontal: 20.w),
            child: Row(
              children: [
                Container(
                  padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 4.h),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.2),
                    borderRadius: BorderRadius.circular(8.r),
                  ),
                  child: Text(
                    'Coming Soon',
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.primary,
                      fontSize: 11.sp,
                      fontWeight: AppFontWeight.label,
                    ),
                  ),
                ),
                SizedBox(width: 10.w),
                Text(
                  'Clinical Platform Preview',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 15.sp,
                    fontWeight: AppFontWeight.label,
                  ),
                ),
                const Spacer(),
                GestureDetector(
                  onTap: () => Navigator.of(context).pop(),
                  child: Icon(Icons.close, color: Colors.grey.shade400, size: 22.sp),
                ),
              ],
            ),
          ),
          SizedBox(height: 8.h),
          Padding(
            padding: EdgeInsets.symmetric(horizontal: 20.w),
            child: Text(
              'The P2P Clinical module is launching soon. Here\'s a sneak peek at what nurses and clinicians will experience.',
              style: TextStyle(
                color: Colors.grey.shade500,
                fontSize: 12.sp,
                height: 1.5,
              ),
            ),
          ),
          SizedBox(height: 16.h),

          // ── Image carousel ───────────────────────────────────────
          Expanded(
            child: PageView.builder(
              controller: _controller,
              itemCount: images.length,
              onPageChanged: (i) => setState(() => _currentPage = i),
              itemBuilder: (ctx, i) => Padding(
                padding: EdgeInsets.symmetric(horizontal: 16.w),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(16.r),
                  child: Image.asset(
                    images[i],
                    fit: BoxFit.contain,
                    errorBuilder: (_, __, ___) => Center(
                      child: Icon(Icons.broken_image, color: Colors.grey.shade700, size: 48),
                    ),
                  ),
                ),
              ),
            ),
          ),

          SizedBox(height: 14.h),

          // ── Page dots ────────────────────────────────────────────
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(
              images.length,
              (i) => AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                margin: EdgeInsets.symmetric(horizontal: 3.w),
                width: _currentPage == i ? 20.w : 7.w,
                height: 7.h,
                decoration: BoxDecoration(
                  color: _currentPage == i ? Theme.of(context).colorScheme.primary : Colors.grey.shade700,
                  borderRadius: BorderRadius.circular(99.r),
                ),
              ),
            ),
          ),

          SizedBox(height: 10.h),

          // ── Nav arrows ───────────────────────────────────────────
          Padding(
            padding: EdgeInsets.symmetric(horizontal: 24.w),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                _NavBtn(
                  icon: Icons.arrow_back_ios_new,
                  enabled: _currentPage > 0,
                  onTap: () => _controller.previousPage(
                    duration: const Duration(milliseconds: 300),
                    curve: Curves.easeInOut,
                  ),
                ),
                Text(
                  '${_currentPage + 1} / ${images.length}',
                  style: TextStyle(color: Colors.grey.shade500, fontSize: 13.sp),
                ),
                _NavBtn(
                  icon: Icons.arrow_forward_ios,
                  enabled: _currentPage < images.length - 1,
                  onTap: () => _controller.nextPage(
                    duration: const Duration(milliseconds: 300),
                    curve: Curves.easeInOut,
                  ),
                ),
              ],
            ),
          ),

          SizedBox(height: 28.h),

          // ── Get notified button ──────────────────────────────────
          Padding(
            padding: EdgeInsets.symmetric(horizontal: 24.w),
            child: SizedBox(
              width: double.infinity,
              height: 50.h,
              child: ElevatedButton(
                onPressed: () => Navigator.of(context).pop(),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Theme.of(context).colorScheme.primary,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14.r),
                  ),
                ),
                child: Text(
                  'Got It — Notify Me When Live',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 14.sp,
                    fontWeight: AppFontWeight.label,
                  ),
                ),
              ),
            ),
          ),

          SizedBox(height: 32.h),
        ],
      ),
    );
  }
}

class _NavBtn extends StatelessWidget {
  final IconData icon;
  final bool enabled;
  final VoidCallback onTap;

  const _NavBtn({required this.icon, required this.enabled, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: enabled ? onTap : null,
      child: Container(
        width: 40.w,
        height: 40.h,
        decoration: BoxDecoration(
          color: enabled ? Colors.grey.shade800 : Colors.grey.shade900,
          borderRadius: BorderRadius.circular(10.r),
        ),
        child: Icon(
          icon,
          color: enabled ? Colors.white : Colors.grey.shade700,
          size: 16.sp,
        ),
      ),
    );
  }
}
