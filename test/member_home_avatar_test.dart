import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/core/utils/constants/image_path.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/tenant_image.dart';
import 'package:pler_to_pler_app/features/home/widgets/member_home_avatar.dart';
import 'package:pler_to_pler_app/widgets/custom_network_image.dart';

void main() {
  testWidgets(
    'Member photo overrides the current gym and removal restores its mark',
    (tester) async {
      int edits = 0, visits = 0;
      Future<void> render(String? gym, String? photo) async {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(
                child: GestureDetector(
                  onTap: () => visits++,
                  child: MemberAvatarFace(
                    size: 44,
                    gymLogo: gym,
                    photo: photo,
                    onEdit: () => edits++,
                  ),
                ),
              ),
            ),
          ),
        );
      }

      String logo() =>
          tester.widget<TenantImage>(find.byType(TenantImage)).source;
      await render(null, null);
      expect(logo(), ImagePath.adminLogo);
      await render('assets/images/first.png', null);
      expect(logo(), 'assets/images/first.png');
      await tester.tap(find.byIcon(Icons.add_rounded));
      expect(edits, 1);
      expect(visits, 0);
      await tester.tapAt(
        tester.getTopLeft(find.byType(MemberAvatarFace)) + const Offset(13, 13),
      );
      expect(visits, 1);
      const photo = 'https://example.org/me.jpg';
      await render('assets/images/first.png', photo);
      expect(
        tester
            .widget<CustomNetworkImage>(find.byType(CustomNetworkImage))
            .imageUrl,
        photo,
      );
      await render('assets/images/second.png', photo);
      final picture = tester.widget<CustomNetworkImage>(
        find.byType(CustomNetworkImage),
      );
      expect(picture.imageUrl, photo);
      expect(
        (picture.fallbackAsset as TenantImage).source,
        'assets/images/second.png',
      );
      await render('assets/images/second.png', null);
      expect(logo(), 'assets/images/second.png');
      await render('', '');
      expect(logo(), ImagePath.adminLogo);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
