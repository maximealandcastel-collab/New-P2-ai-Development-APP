import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/utils/constants/image_path.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/tenant_image.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';

class PlatformBrandHeader extends StatelessWidget {
  const PlatformBrandHeader({super.key, this.compact = false});
  final bool compact;
  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: EnterpriseService.instance.active,
    builder: (context, _, __) {
      final tenant = TenantBrandService.to;
      final logo = tenant.logoAssetPath ?? '';
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 5),
        child: Row(
          children: [
            SizedBox.square(
              dimension: compact ? 24 : 34,
              child: TenantImage(
                logo.isEmpty ? ImagePath.adminLogo : logo,
                fit: BoxFit.contain,
              ),
            ),
            Container(
              margin: EdgeInsets.symmetric(horizontal: compact ? 7 : 9),
              width: 1.5,
              height: compact ? 14 : 20,
              color: tenant.primaryColor,
            ),
            Flexible(
              child: Text(
                tenant.displayName,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: compact ? 13 : 16,
                  letterSpacing: -.3,
                  height: 1.15,
                  fontWeight: FontWeight.w600,
                  color: const Color(0xff161619),
                ),
              ),
            ),
          ],
        ),
      );
    },
  );
}
