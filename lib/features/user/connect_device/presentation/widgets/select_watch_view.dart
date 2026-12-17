import 'dart:io';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/constants/supported_watch_type.dart';
import 'package:pler_to_pler_app/features/user/connect_device/presentation/controllers/device_pairing_controller.dart';

class SelectWatchView extends StatelessWidget {
  const SelectWatchView({super.key, required this.controller});

  final DevicePairingController controller;

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    body: CustomPaint(
      painter: const _Waves(),
      child: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 540),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(22, 24, 22, 40),
              children: [
                Row(
                  children: [
                    Semantics(
                      button: true,
                      label: 'Back',
                      child: _frame(
                        radius: 10,
                        onTap: controller.cancelPairing,
                        child: const SizedBox.square(
                          dimension: 42,
                          child: Icon(
                            Icons.arrow_back_ios_new_rounded,
                            size: 19,
                            color: _ink,
                          ),
                        ),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        'Choose Your Watch',
                        textAlign: TextAlign.center,
                        style: _type(19, bold: true),
                      ),
                    ),
                    const SizedBox(width: 44),
                  ],
                ),
                Center(
                  child: Container(
                    margin: const EdgeInsets.only(top: 5),
                    width: 38,
                    height: 2.5,
                    decoration: BoxDecoration(
                      color: _orange,
                      borderRadius: BorderRadius.circular(3),
                    ),
                  ),
                ),
                const SizedBox(height: 17),
                Text(
                  'Only one watch can be active at a time. Switching watches replaces your current connection.',
                  textAlign: TextAlign.center,
                  style: _type(12.5, color: _gray),
                ),
                const SizedBox(height: 29),
                Obx(() {
                  final error = controller.pairingError.value;
                  return error.isEmpty
                      ? const SizedBox.shrink()
                      : Semantics(
                          liveRegion: true,
                          child: Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: Text(
                              error,
                              textAlign: TextAlign.center,
                              style: _type(13, color: const Color(0xffa32814)),
                            ),
                          ),
                        );
                }),
                for (final watch in SupportedWatchType.all)
                  _card(watch, !watch.usesHealthKit || Platform.isIOS),
              ],
            ),
          ),
        ),
      ),
    ),
  );
  Widget _card(SupportedWatchType watch, bool enabled) => Padding(
    padding: const EdgeInsets.only(bottom: 15),
    child: Semantics(
      button: true,
      enabled: enabled,
      child: Opacity(
        opacity: enabled ? 1 : .65,
        child: _frame(
          radius: 15,
          onTap: enabled ? () => controller.selectWatchType(watch) : null,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 14),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(13),
                    gradient: const LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [Color(0xfffff4eb), Color(0xffffdfc5)],
                    ),
                  ),
                  child: Icon(
                    watch.usesHealthKit ? Icons.apple : Icons.bluetooth_rounded,
                    size: 28,
                    color: _orange,
                  ),
                ),
                Container(
                  height: 39,
                  width: 1,
                  color: const Color(0xffced0d6),
                  margin: const EdgeInsets.symmetric(horizontal: 11),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(watch.displayName, style: _type(16, bold: true)),
                      const SizedBox(height: 3),
                      Text(
                        enabled
                            ? watch.description
                            : 'Available on iPhone only',
                        style: _type(12.5, color: _gray),
                      ),
                    ],
                  ),
                ),
                if (enabled)
                  const Padding(
                    padding: EdgeInsets.only(left: 7),
                    child: Icon(
                      Icons.arrow_forward_ios_rounded,
                      color: _ink,
                      size: 16,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

const _ink = Color(0xff111118),
    _orange = Color(0xffff6500),
    _gray = Color(0xff595966);
TextStyle _type(double size, {bool bold = false, Color color = _ink}) =>
    TextStyle(
      inherit: false,
      fontFamily: 'P2PIntro',
      fontSize: size,
      fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
      color: color,
      height: 1.32,
      letterSpacing: -.28,
    );
Widget _frame({
  required double radius,
  required Widget child,
  VoidCallback? onTap,
}) => Container(
  padding: const EdgeInsets.all(1.2),
  decoration: BoxDecoration(
    borderRadius: BorderRadius.circular(radius),
    gradient: const LinearGradient(colors: [_ink, _orange]),
    boxShadow: const [
      BoxShadow(color: Color(0x12b64a00), blurRadius: 12, offset: Offset(1, 5)),
    ],
  ),
  child: Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(radius - 1.2),
    clipBehavior: Clip.antiAlias,
    child: InkWell(onTap: onTap, child: child),
  ),
);

class _Waves extends CustomPainter {
  const _Waves();
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = .42;
    for (int i = 0; i < 23; i++) {
      final t = i / 22;
      pen.color = _orange.withValues(alpha: .55 - .42 * t);
      canvas.drawPath(
        Path()
          ..moveTo(w * (.61 + .21 * t), -4)
          ..cubicTo(w * .84, 12, w * .89, 51 - 24 * t, w + 3, 68 - 35 * t),
        pen,
      );
      canvas.drawPath(
        Path()
          ..moveTo(-3, h - 18 - 34 * t)
          ..cubicTo(
            w * .12,
            h - 18 - 34 * t,
            w * .16,
            h + 3 - 22 * t,
            w * (.29 + .18 * t),
            h + 2,
          ),
        pen,
      );
    }
  }

  @override
  bool shouldRepaint(_Waves oldDelegate) => false;
}
