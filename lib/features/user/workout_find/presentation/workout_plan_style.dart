import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';

/// Shared only by split selection and generated workout results.
BoxDecoration planSurface(BuildContext context, {bool selected = false}) {
  final accent = BrandColors.of(context).primary;
  return BoxDecoration(
    borderRadius: BorderRadius.circular(17),
    border: Border.all(
      color: selected ? accent : const Color(0x26251b12),
      width: selected ? 1.4 : 1,
    ),
    gradient: LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: [
        Colors.white,
        Color.lerp(Colors.white, accent, selected ? .15 : .065)!,
      ],
    ),
    boxShadow: const [
      BoxShadow(color: Color(0x12000000), blurRadius: 9, offset: Offset(0, 4)),
      BoxShadow(color: Color(0x0c000000), offset: Offset(0, 1)),
    ],
  );
}

class PlanBadge extends StatelessWidget {
  const PlanBadge(this.label, {super.key});
  final String label;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: BrandColors.of(context).soft,
      borderRadius: BorderRadius.circular(32),
    ),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
      child: Text(label, style: const TextStyle(
        fontSize: 12, height: 1.25, color: Color(0xff332a24), fontWeight: FontWeight.w500,
      )),
    ),
  );
}

class PlanSchedule extends StatelessWidget {
  const PlanSchedule(this.days, {super.key});
  final List<String> days;

  @override
  Widget build(BuildContext context) {
    final brand = BrandColors.of(context);
    return Column(children: [
      for (final (index, day) in days.indexed)
        Padding(
          padding: EdgeInsets.only(top: index == 0 ? 0 : 8),
          child: Row(children: [
            Container(
              constraints: const BoxConstraints(minWidth: 23, minHeight: 23),
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(shape: BoxShape.circle, color: brand.soft),
              child: Text('${index + 1}', textAlign: TextAlign.center,
                style: TextStyle(color: brand.dark, fontWeight: FontWeight.w600, fontSize: 12)),
            ),
            const SizedBox(width: 10),
            Expanded(child: Text(day, style: const TextStyle(
              color: Color(0xff242329), height: 1.32, fontSize: 13, fontWeight: FontWeight.w500,
            ))),
          ]),
        ),
    ]);
  }
}

class PlanAction extends StatelessWidget {
  const PlanAction({super.key, required this.label, required this.onPressed, this.busy = false});
  final String label;
  final VoidCallback? onPressed;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final brand = BrandColors.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(40),
        gradient: onPressed == null && !busy ? null : LinearGradient(
          begin: Alignment.topCenter, end: Alignment.bottomCenter,
          colors: [brand.primary, Color.lerp(brand.primary, Colors.black, .21)!],
        ),
        color: const Color(0xffe4e4e9),
      ),
      child: TextButton(
        onPressed: busy ? null : onPressed,
        style: TextButton.styleFrom(
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          foregroundColor: brand.onPrimary,
          disabledForegroundColor: const Color(0xff595961),
          shape: const StadiumBorder(),
        ),
        child: busy
            ? SizedBox.square(dimension: 20, child: CircularProgressIndicator(
                color: brand.onPrimary, strokeWidth: 2))
            : Text(label, textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      ),
    );
  }
}
