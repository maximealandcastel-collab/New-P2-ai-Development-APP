import 'package:pler_to_pler_app/widgets/workout_brand_header.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/tenant_image.dart';

/// Shared placement for all gym builds; see docs/enterprise/HOME_BRANDING.md.
class HomeGymBrand extends StatelessWidget {
  const HomeGymBrand({super.key, this.trailing});

  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder(
      valueListenable: EnterpriseService.instance.active,
      builder: (context, _, _) {
        final brand = TenantBrandService.to.activeBrand;
        if (brand == null) {
          if (trailing == null) return const SizedBox.shrink();
          return Padding(
            padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 0),
            child: Align(alignment: Alignment.centerLeft, child: trailing),
          );
        }
        if (trailing == null) {
          final color = brand.primaryColor;
          return CustomPaint(
            painter: _GymRibbon(color),
            child: Padding(
              padding: EdgeInsets.fromLTRB(16.w, 19.h, 42.w, 6.h),
              child: Row(
                children: [
                  Container(
                    width: 64.r,
                    height: 64.r,
                    padding: EdgeInsets.all(5.r),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(17.r),
                      boxShadow: [
                        BoxShadow(
                          color: color.withOpacity(.22),
                          blurRadius: 14,
                          offset: const Offset(0, 5),
                        ),
                      ],
                    ),
                    child: Semantics(
                      button: true,
                      label: '${brand.displayName} account menu',
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: openBrandAccountMenu,
                        child: TenantImage(
                          brand.logoAssetPath,
                          fit: BoxFit.contain,
                        ),
                      ),
                    ),
                  ),
                  Container(
                    width: 1,
                    height: 34.r,
                    color: Colors.black26,
                    margin: EdgeInsets.symmetric(horizontal: 9.w),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          brand.displayName,
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 20.sp,
                            height: 1.15,
                            letterSpacing: -.55,
                            color: const Color(0xff111315),
                          ),
                        ),
                        SizedBox(height: 5.h),
                        Text.rich(
                          TextSpan(
                            text: 'POWERED BY ',
                            children: [
                              TextSpan(
                                text: 'P2P FITTECH AI',
                                style: TextStyle(
                                  color: HSLColor.fromColor(
                                    color,
                                  ).withLightness(.3).toColor(),
                                ),
                              ),
                            ],
                          ),
                          style: TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 10.sp,
                            letterSpacing: .35,
                            color: const Color(0xff64656A),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          );
        }
        return Padding(
          padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 0),
          child: Row(
            children: [
              Semantics(
                image: true,
                label: '${brand.displayName} logo',
                child: Container(
                  width: 44.r,
                  height: 44.r,
                  padding: EdgeInsets.all(7.r),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14.r),
                    border: Border.all(
                      color: brand.primaryColor.withValues(alpha: 0.2),
                    ),
                  ),
                  child: TenantImage(brand.logoAssetPath, fit: BoxFit.contain),
                ),
              ),
              SizedBox(width: 8.w),
              Expanded(
                child: Text(
                  brand.displayName,
                  style: TextStyle(
                    color: Theme.of(context).colorScheme.onSurface,
                    fontSize: 14.sp,
                    fontWeight: AppFontWeight.section,
                  ),
                ),
              ),
              ...[
                SizedBox(width: 10.w),
                Flexible(
                  flex: 2,
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerRight,
                    child: trailing,
                  ),
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _GymRibbon extends CustomPainter {
  final Color color;
  const _GymRibbon(this.color);
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final ribbon = Path()
      ..moveTo(w * .67, h)
      ..cubicTo(w * .87, h, w * .87, 0, w, 0)
      ..lineTo(w, h * .19)
      ..cubicTo(w * .89, h * .2, w * .9, h, w * .67, h)
      ..close();
    canvas.drawShadow(ribbon, color, 9, false);
    canvas.drawPath(
      ribbon,
      Paint()
        ..shader = LinearGradient(
          colors: [Colors.white.withOpacity(0), color.withOpacity(.14), color],
          stops: const [0, .58, 1],
        ).createShader(ribbon.getBounds()),
    );
  }

  @override
  bool shouldRepaint(_GymRibbon old) => old.color != color;
}
