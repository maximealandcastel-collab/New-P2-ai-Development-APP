import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/helpers/string_format.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/features/profile/presentation/screens/widgets/profile_fixed_account_card.dart';
import 'package:pler_to_pler_app/features/profile/presentation/screens/widgets/profile_info_section_card.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class ProfileInformationScreen extends StatelessWidget {
  const ProfileInformationScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final user = ProfileController.to.userData;
      final personalRows = StringFormat.buildPersonalProfileRows(user);
      final fitnessRows = StringFormat.buildFitnessProfileRows(user);
      final hasAccountInfo = StringFormat.hasAccountInfo(user);

      return AccountInset(
        child: SliverScaffold(
          appBar: CustomSliverAppBar(
            title: 'Profile Information',
            titleSize: 17,
          ),
          bodyList: [
            SizedBox(height: 16.h).asSliver,
            if (hasAccountInfo) ...[
              ProfileFixedAccountCard(
                email: user?.email ?? '',
                username: user?.preferredName,
              ).asSliverWithPadding(horizontal: 16.w),
              SizedBox(height: 12.h).asSliver,
            ],
            ProfileInfoSectionCard(
              title: 'Personal details',
              onEdit: () => Get.toNamed(AppRoute.editPersonalInfoScreen),
              rows: personalRows,
            ).asSliverWithPadding(horizontal: 16.w),
            SizedBox(height: 12.h).asSliver,
            ProfileInfoSectionCard(
              title: 'Fitness profile',
              onEdit: () => Get.toNamed(AppRoute.editFitnessInfoScreen),
              rows: fitnessRows,
            ).asSliverWithPadding(horizontal: 16.w),
            SizedBox(height: 12.h).asSliver,

            AccountPanel(
              child: ListTile(
                contentPadding: EdgeInsets.zero,
                leading: Icon(
                  Icons.lock_outline,
                  color: Theme.of(context).colorScheme.primary,
                ),
                title: const Text('Change password'),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => Get.toNamed(AppRoute.changePasswordScreen),
              ),
            ).asSliverWithPadding(horizontal: 16.w),
            SizedBox(height: 100.h).asSliver,
          ],
        ),
      );
    });
  }
}
