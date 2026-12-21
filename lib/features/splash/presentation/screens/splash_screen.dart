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
                      alignment: const Alignment(0, -.06),
                      child: Obx(() {
                        final index = controller.currentImageIndex.value;
                        return FadeTransition(
                          opacity: controller.fadeAnimation,
                          child: ScaleTransition(
                            scale: controller.scaleAnimation,
                            child: _BrandLogoOrb(
                              assetPath: splashImages[index],
                              diameter: 158 * unit,
                            ),
                          ),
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

/// Reusable game-console-style branded curtain used when the app is exited
/// into the switcher and clicked back into, blocking the underlying UI with a
/// subtle warm gradient, pulsing P2P logo, and bottom "POWERED BY" footer.
class AppBrandCurtain extends StatefulWidget {
  const AppBrandCurtain({super.key});

  @override
  State<AppBrandCurtain> createState() => _AppBrandCurtainState();
}

class _AppBrandCurtainState extends State<AppBrandCurtain>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulse;
  late final Animation<double> _opacity;
  late final Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    _pulse = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 620),
    )..repeat(reverse: true);
    final curved = CurvedAnimation(parent: _pulse, curve: Curves.easeInOut);
    _opacity = Tween<double>(begin: 0.42, end: 1.0).animate(curved);
    _scale = Tween<double>(begin: 0.94, end: 1.02).animate(curved);
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      child: Semantics(
        label: 'P2P FitTech AI',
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
                      alignment: const Alignment(0, -.06),
                      child: FadeTransition(
                        opacity: _opacity,
                        child: ScaleTransition(
                          scale: _scale,
                          child: _BrandLogoOrb(
                            assetPath: Assets.images.logo.path,
                            diameter: 158 * unit,
                          ),
                        ),
                      ),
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

class _BrandLogoOrb extends StatelessWidget {
  const _BrandLogoOrb({
    required this.assetPath,
    required this.diameter,
  });

  final String assetPath;
  final double diameter;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: diameter,
      height: diameter,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        boxShadow: [
          BoxShadow(
            color: Color(0x24ff9100),
            blurRadius: 28,
            spreadRadius: 2,
            offset: Offset(0, 8),
          ),
        ],
        color: Colors.white,
      ),
      child: Image.asset(assetPath, fit: BoxFit.contain),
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

    // Subtle full-screen warm gradient backdrop
    canvas.drawRect(
      Rect.fromLTWH(0, 0, w, h),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [
            Color(0xfffff5eb),
            Color(0xffffffff),
            Color(0xfffff7f0),
          ],
          stops: [0, .52, 1],
        ).createShader(Rect.fromLTWH(0, 0, w, h)),
    );

    // Soft top-right ambient radial glow
    canvas.drawRect(
      Rect.fromLTWH(0, 0, w, h * .45),
      Paint()
        ..shader = const RadialGradient(
          center: Alignment(0.95, -0.85),
          radius: 1.15,
          colors: [Color(0x33ff9100), Color(0x00ff9100)],
        ).createShader(Rect.fromLTWH(0, 0, w, h * .45)),
    );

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
          colors: [Color(0x00ffffff), Color(0xfffdf1e4), Colors.white],
          stops: [0, .69, .95],
        ).createShader(Rect.fromLTRB(0, h * .66, w, h)),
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
          colors: [Color(0x70ff9c38), Color(0x28ffdcb5), Color(0x00ffffff)],
          stops: [0, .58, 1],
        ).createShader(Rect.fromLTRB(0, h * .74, w, h)),
    );
  }

  @override
  bool shouldRepaint(_SplashWaves oldDelegate) => false;
}
