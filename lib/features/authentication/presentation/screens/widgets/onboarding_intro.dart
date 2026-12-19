import 'package:flutter/material.dart';

class OnboardingIntro extends StatelessWidget {
  const OnboardingIntro(this.description, {super.key, required this.style});

  final String description;
  final TextStyle style;

  @override
  Widget build(BuildContext context) => Text(description, style: style);
}
