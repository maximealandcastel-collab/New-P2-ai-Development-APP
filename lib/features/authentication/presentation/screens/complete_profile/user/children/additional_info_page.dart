import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:pler_to_pler_app/core/helpers/helper_data.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/controllers/profile_complete_controller.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/screens/widgets/complete_profile_page_title.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class AdditionalInfoPage extends StatelessWidget {
  const AdditionalInfoPage({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = ProfileCompleteController.of(context);

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const CompleteProfilePageTitle(text: 'What\'s your additional\ninfo?'),
        SizedBox(height: 16.h),
        CustomTextField(
          labelText: 'Preferred name',
          hintText: 'Eg : john',
          controller: controller.preferredNameController,
          validator: (value) {
            if (value == null || value.trim().isEmpty) {
              return 'Please enter your preferred name';
            }
            return null;
          },
        ),
        MenuDropdownField(
          labelText: 'Motivation style',
          hintText: 'Select motivation (e.g. balanced)',
          controller: controller.motivationStyleController,
          options: HelperData.motivationStyleDisplayOptions,
          validator: (value) {
            if (value == null || value.trim().isEmpty) {
              return 'Please select your motivation style';
            }
            return null;
          },
        ),
      ],
    );
  }
}
