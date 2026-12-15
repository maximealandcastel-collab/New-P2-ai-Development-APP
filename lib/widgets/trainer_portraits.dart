import 'package:flutter/material.dart';

class TrainerPortraits extends StatelessWidget {
  const TrainerPortraits(this.size, {super.key});
  final double size;
  @override
  Widget build(BuildContext context) {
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
                  boxShadow: [
                    BoxShadow(
                      color: Color(0x12A74E18),
                      offset: Offset(0, 4),
                      blurRadius: 13,
                    ),
                  ],
                ),
                child: ClipOval(child: PaywallPhoto(faces[i])),
              ),
            ),
        ],
      ),
    );
  }
}

// Source rectangles use the original 1284 × 2666 artwork. Clip before fitting
// so only the requested photograph can appear at any device aspect ratio.
class PaywallPhoto extends StatelessWidget {
  const PaywallPhoto(this.region, {super.key});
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
