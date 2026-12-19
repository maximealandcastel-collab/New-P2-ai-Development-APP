import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/utils/assets.gen.dart';
import 'package:pler_to_pler_app/features/splash/controllers/splash_controller.dart';

class SplashScreen extends StatelessWidget {
  SplashScreen({super.key});

  final controller = SplashController.to;
  final List<String> splashImages = [
    Assets.images.logo.path,
    Assets.images.logo.path,
    Assets.images.logo.path,
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: Semantics(
        label: 'Loading P2P FitTech AI',
        excludeSemantics: true,
        child: CustomPaint(
          painter: const _SplashWaves(),
          child: SafeArea(
            child: LayoutBuilder(
              builder: (context, bounds) {
                final unit = (bounds.maxWidth / 390)
                    .clamp(0.0, bounds.maxHeight / 560)
                    .clamp(0.0, 1.4)
                    .toDouble();
                return Stack(
                  fit: StackFit.expand,
                  children: [
                    Align(
                      alignment: const Alignment(0, -.1),
                      child: Obx(() {
                        final index = controller.currentImageIndex.value;
                        return Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            FadeTransition(
                              opacity: controller.fadeAnimation,
                              child: ScaleTransition(
                                scale: controller.scaleAnimation,
                                child: Container(
                                  width: 150 * unit,
                                  height: 150 * unit,
                                  decoration: const BoxDecoration(
                                    shape: BoxShape.circle,
                                    boxShadow: [
                                      BoxShadow(
                                        color: Color(0x19ff9100),
                                        blurRadius: 20,
                                        offset: Offset(4, 6),
                                      ),
                                    ],
                                    color: Colors.white,
                                  ),
                                  child: Image.asset(splashImages[index], fit: BoxFit.contain),
                                ),
                              ),
                            ),
                            SizedBox(height: 36 * unit),
                            SizedBox(
                              width: 200 * unit,
                              height: 10 * unit,
                              child: AnimatedBuilder(
                                animation: controller.animationController,
                                builder: (context, _) {
                                  // Each fade-in and fade-out advances one segment.
                                  final pulse = controller.animationController;
                                  final segment = pulse.status == AnimationStatus.reverse
                                      ? 2 - pulse.value
                                      : pulse.value;
                                  final progress =
                                      (2 * index + segment) / (2 * splashImages.length - 1);
                                  return _LoadingTrack(progress);
                                },
                              ),
                            ),
                          ],
                        );
                      }),
                    ),
                    Positioned(
                      bottom: bounds.maxHeight * .045,
                      left: 0,
                      right: 0,
                      child: Center(
                        child: SizedBox(
                          width: 268 * unit,
                          child: const FittedBox(child: _SplashCredit()),
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

class _LoadingTrack extends StatelessWidget {
  const _LoadingTrack(this.progress);
  final double progress;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(99);
    return DecoratedBox(
      decoration: BoxDecoration(color: const Color(0xffeaeaea), borderRadius: radius),
      child: Align(
        alignment: Alignment.centerLeft,
        child: FractionallySizedBox(
          widthFactor: progress,
          heightFactor: 1,
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: radius,
              border: Border.all(color: Colors.white, width: .8),
              gradient: const LinearGradient(
                colors: [Color(0xffff8500), Color(0xffffa300), Color(0xffffe5ca)],
                stops: [0, .78, 1],
              ),
              boxShadow: const [
                BoxShadow(color: Color(0x48ff9400), blurRadius: 14, offset: Offset(0, 4)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SplashCredit extends StatelessWidget {
  const _SplashCredit();

  @override
  Widget build(BuildContext context) {
    const orange = Color(0xffff8700);
    Widget line(Alignment start) => Container(
      width: 52,
      height: 2,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(2),
        gradient: LinearGradient(
          begin: start,
          end: -start,
          colors: const [orange, Color(0x00ff8700)],
        ),
      ),
    );
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Text(
          'POWERED BY',
          style: TextStyle(
            fontSize: 9,
            letterSpacing: 3.1,
            fontWeight: FontWeight.w600,
            color: Color(0xff545454),
          ),
        ),
        const SizedBox(height: 4),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            line(Alignment.centerRight),
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 11),
              child: Text.rich(
                TextSpan(
                  text: 'P2P ',
                  children: [
                    TextSpan(
                      text: 'FitTech AI',
                      style: TextStyle(color: orange),
                    ),
                  ],
                ),
                style: TextStyle(
                  fontSize: 20,
                  fontStyle: FontStyle.italic,
                  fontWeight: FontWeight.w800,
                  color: Color(0xff515151),
                ),
              ),
            ),
            line(Alignment.centerLeft),
          ],
        ),
      ],
    );
  }
}

class _SplashWaves extends CustomPainter {
  const _SplashWaves();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final back = Path()
      ..moveTo(0, h * .855)
      ..cubicTo(w * .33, h * .79, w * .54, h * .96, w, h * .66)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      back,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Colors.white, Color(0xfffcf6f0), Colors.white],
          stops: [0, .69, .9],
        ).createShader(Rect.fromLTRB(0, h * .66, w, h * .9)),
    );
    final front = Path()
      ..moveTo(0, h * .935)
      ..cubicTo(w * .36, h * .75, w * .47, h * .94, w, h * .74)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      front,
      Paint()
        ..shader = const RadialGradient(
          center: Alignment.topRight,
          radius: 1.35,
          colors: [Color(0xffffba70), Color(0xfffff4e9), Colors.white],
          stops: [0, .58, 1],
        ).createShader(Rect.fromLTRB(0, h * .74, w, h * .86)),
    );
  }

  @override
  bool shouldRepaint(_SplashWaves oldDelegate) => false;
}
