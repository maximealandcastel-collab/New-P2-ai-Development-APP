import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/features/smarter_care/presentation/screens/smarter_care_screen.dart';

/// Keep legacy callers on the same chooser as the main onboarding route.
class OnboardingSelectionScreen extends StatelessWidget {
  const OnboardingSelectionScreen({super.key});

  @override
  Widget build(BuildContext context) => const SmarterCareScreen();
}
