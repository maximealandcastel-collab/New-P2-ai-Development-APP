import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/utils/constants/image_path.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/tenant_image.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';

class WorkoutBrandHeader extends StatelessWidget {
  const WorkoutBrandHeader({super.key, this.onBack});
  final VoidCallback? onBack;
  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: EnterpriseService.instance.active,
    builder: (context, _, __) {
      final tenant = TenantBrandService.to;
      final logo = tenant.logoAssetPath ?? '';
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          children: [
            SizedBox(
              width: 48,
              child: onBack == null
                  ? null
                  : IconButton(
                      tooltip: MaterialLocalizations.of(
                        context,
                      ).backButtonTooltip,
                      onPressed: onBack,
                      icon: const Icon(
                        Icons.arrow_back_ios_new_rounded,
                        size: 19,
                      ),
                    ),
            ),
            Expanded(
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  SizedBox.square(
                    dimension: 40,
                    child: TenantImage(
                      logo.isEmpty ? ImagePath.adminLogo : logo,
                      fit: BoxFit.contain,
                    ),
                  ),
                  Container(
                    margin: const EdgeInsets.symmetric(horizontal: 10),
                    width: 2,
                    height: 23,
                    color: tenant.primaryColor,
                  ),
                  Flexible(
                    child: Text(
                      tenant.displayName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 18,
                        letterSpacing: -.45,
                        fontWeight: FontWeight.w700,
                        color: Color(0xff161619),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 48),
          ],
        ),
      );
    },
  );
}
