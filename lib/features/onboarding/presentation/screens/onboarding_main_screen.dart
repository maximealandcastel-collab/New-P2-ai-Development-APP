import 'dart:developer';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/features/onboarding/controller/onboarding_controller.dart';
import 'package:pler_to_pler_app/features/onboarding/model/onboarding_item_model.dart';
import 'package:pler_to_pler_app/features/onboarding/presentation/widgets/onboarding_typography.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class OnboardingMainScreen extends StatelessWidget {
  OnboardingMainScreen({super.key});

  final controller = Get.find<OnboardingController>();

  @override
  Widget build(BuildContext context) {
    return PearlScaffold(
      body: Stack(
        children: [
          PageView.builder(
            controller: controller.pageController,
            itemCount: onboardingList.length,
            onPageChanged: controller.onPageChanged,
            itemBuilder: (context, index) {
              final item = onboardingList[index];
              return Stack(
                children: [
                  Positioned.fill(
                    child: ShaderMask(
                      blendMode: BlendMode.dstIn,
                      shaderCallback: (bounds) => const LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Colors.white, Colors.white, Colors.transparent],
                        stops: [0, .36, .72],
                      ).createShader(bounds),
                      child: Image.asset(item.image, fit: BoxFit.cover),
                    ),
                  ),
                  Positioned.fill(
                    child: SafeArea(
                      child: Align(
                        alignment: Alignment.bottomCenter,
                        child: SingleChildScrollView(
                          reverse: true,
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: P2PResponsive.maxContentWidth),
                            child: Padding(
                              padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    item.title,
                                    textAlign: TextAlign.center,
                                    style: OnboardingTypography.headline(context),
                                  ),
                                  const SizedBox(height: 12),
                                  Text(
                                    item.subtitle,
                                    textAlign: TextAlign.center,
                                    style: OnboardingTypography.description(context),
                                  ),
                                  const SizedBox(height: 28),
                                  Obx(
                                    () => Row(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: List.generate(
                                        onboardingList.length,
                                        (dotIndex) => Container(
                                          margin: const EdgeInsets.symmetric(horizontal: 4),
                                          height: 6,
                                          width: controller.currentIndex.value == dotIndex ? 34 : 6,
                                          decoration: BoxDecoration(
                                            color: controller.currentIndex.value == dotIndex
                                                ? Theme.of(context).colorScheme.primary
                                                : Theme.of(context).colorScheme.primary.withOpacity(0.25),
                                            borderRadius: BorderRadius.circular(12),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 20),
                                  CustomButton(
                                    label: 'Next',
                                    height: 50,
                                    radius: 18,
                                    fontSize: OnboardingTypography.action(context).fontSize,
                                    fontWeight: FontWeight.w400,
                                    onPressed: controller.nextPage,
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),

          Positioned(
            top: MediaQuery.paddingOf(context).top + 18.h,
            right: 20.w,
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () {
                log("Skip");
                Get.offAllNamed(AppRoute.smarterCareScreen);
              },
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 8.h),
                child: Text(
                  "Skip",
                  style: OnboardingTypography.action(context).copyWith(
                    color: const Color(0xFF343438),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
