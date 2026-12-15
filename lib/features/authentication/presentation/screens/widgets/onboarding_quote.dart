import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/widgets/trainer_portraits.dart';

class OnboardingQuote extends StatelessWidget {
  const OnboardingQuote({super.key, this.trainer = false});
  final bool trainer;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 22, bottom: 8),
    child: DecoratedBox(
      decoration: BoxDecoration(
        color: const Color(0xfffff3e9),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xfff8d9c1)),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 17),
        child: LayoutBuilder(
          builder: (context, box) {
            final stack =
                box.maxWidth < 254 ||
                MediaQuery.textScalerOf(context).scale(14) > 18;
            final portraits = TrainerPortraits(
              (box.maxWidth * .137).clamp(36.0, 52.0).toDouble(),
            );
            final quote = Text.rich(
              TextSpan(
                children: [
                  TextSpan(
                    text: trainer ? '“Great coaching ' : '“Progress starts ',
                    style: const TextStyle(color: Color(0xffb94a0a)),
                  ),
                  TextSpan(
                    text: trainer
                        ? 'starts with listening.”'
                        : 'with showing up.”',
                  ),
                ],
              ),
              textAlign: stack ? TextAlign.center : TextAlign.start,
              style: const TextStyle(
                fontSize: 15,
                height: 1.28,
                fontWeight: FontWeight.w800,
                color: Color(0xff201e1c),
              ),
            );
            if (stack)
              return Column(
                mainAxisSize: MainAxisSize.min,
                children: [portraits, const SizedBox(height: 12), quote],
              );
            return Row(
              children: [
                portraits,
                Expanded(
                  child: Container(
                    margin: const EdgeInsets.only(left: 13),
                    padding: const EdgeInsets.only(left: 13),
                    decoration: const BoxDecoration(
                      border: Border(
                        left: BorderSide(color: Color(0xffdf733a), width: 1.2),
                      ),
                    ),
                    child: quote,
                  ),
                ),
              ],
            );
          },
        ),
      ),
    ),
  );
}
