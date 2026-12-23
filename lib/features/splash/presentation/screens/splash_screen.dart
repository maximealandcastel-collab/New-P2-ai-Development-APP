import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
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
        child: _IntroLights(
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
          painter: PearlWaves(Theme.of(context).colorScheme.primary),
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

class _IntroLights extends StatelessWidget {
  const _IntroLights({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final accent = Theme.of(context).colorScheme.primary;
    final still = MediaQuery.disableAnimationsOf(context);
    return Stack(
      fit: StackFit.expand,
      children: [
        RepaintBoundary(
          child: CustomPaint(
            painter: PearlWaves(accent, secondaryArc: PearlArc.lowerLeft),
          ),
        ),
        IgnorePointer(
          child: RepaintBoundary(
            child: TweenAnimationBuilder<double>(
              tween: Tween(begin: still ? 1.0 : 0.0, end: 1.0),
              duration: still ? Duration.zero : const Duration(milliseconds: 2600),
              curve: Curves.easeInOutSine,
              builder: (_, progress, __) => CustomPaint(
                painter: _LightTrails(accent, still ? .5 : progress),
              ),
            ),
          ),
        ),
        child,
      ],
    );
  }
}

class _LightTrails extends CustomPainter {
  const _LightTrails(this.accent, this.progress);

  final Color accent;
  final double progress;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final drift = (progress - .5) * h * .026;
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..shader = LinearGradient(
        colors: [
          Color.lerp(accent, Colors.white, .5)!.withValues(alpha: .72),
          accent.withValues(alpha: 0),
        ],
      ).createShader(Rect.fromLTWH(0, 0, w * .62, h));
    final glow = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 10
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 10)
      ..shader = LinearGradient(
        colors: [accent.withValues(alpha: .18), accent.withValues(alpha: 0)],
      ).createShader(Rect.fromLTWH(0, 0, w * .62, h));

    // Mirror the upper trail diagonally, keeping both clear of the logo.
    for (final lower in [false, true]) {
      canvas.save();
      if (lower) {
        canvas.translate(w, h);
        canvas.scale(-1, -1);
      }
      final y = h * (lower ? .24 : .21) + drift;
      final path = Path()
        ..moveTo(-w * .06, y)
        ..quadraticBezierTo(w * .28, y + h * .015, w * .64, y - h * .13);
      canvas.drawPath(path, glow);
      canvas.drawPath(path, stroke..strokeWidth = .85);
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_LightTrails old) =>
      old.progress != progress || old.accent != accent;
}
