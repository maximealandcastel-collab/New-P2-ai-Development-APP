import 'package:flutter/material.dart';

/// Keeps the brand mark clear of the form as the introduction wraps.
class OnboardingIntro extends StatelessWidget {
  const OnboardingIntro(this.description, {super.key, required this.style});

  final String description;
  final TextStyle style;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final stacked =
          constraints.maxWidth < 290 ||
          MediaQuery.textScalerOf(context).scale(16) > 20;
      final size = stacked ? 46.0 : 60.0;
      final logo = Image.asset(
        'assets/images/logo.png',
        width: size,
        height: size,
        fit: BoxFit.contain,
        semanticLabel: 'P2P FitTech AI',
      );
      final copy = Text(description, style: style);
      if (stacked) {
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            copy,
            const SizedBox(height: 10),
            Align(alignment: AlignmentDirectional.centerEnd, child: logo),
          ],
        );
      }
      return Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(child: copy),
          const SizedBox(width: 14),
          logo,
        ],
      );
    },
  );
}
