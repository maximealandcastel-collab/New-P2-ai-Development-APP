import 'package:pler_to_pler_app/features/authentication/presentation/screens/widgets/onboarding_quote.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:pler_to_pler_app/core/helpers/helper_data.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/controllers/profile_complete_controller.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/screens/widgets/complete_profile_page_title.dart';
import 'package:pler_to_pler_app/widgets/dynamic_field_list_widget.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class GymInfoPage extends StatelessWidget {
  const GymInfoPage({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = ProfileCompleteController.of(context);

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const CompleteProfilePageTitle(
          text: 'Where and how do you train?',
          center: true,
        ),
        SizedBox(height: 16.h),
        MenuDropdownField(
          labelText: 'Available equipment',
          hintText: 'Select equipment',
          controller: controller.equipmentController,
          options: HelperData.equipmentDisplayOptions,
          validator: (value) {
            if (value == null || value.trim().isEmpty) {
              return 'Please select your available equipment';
            }
            return null;
          },
        ),
        CustomTextField(
          labelText: 'Weekly training days',
          hintText: 'Eg : 4',
          keyboardType: TextInputType.number,
          controller: controller.trainingDaysController,
          inputFormatter: [FilteringTextInputFormatter.digitsOnly],
          validator: (value) {
            if (value == null || value.trim().isEmpty) {
              return 'Please enter your weekly training days';
            }
            final days = int.tryParse(value.trim());
            if (days == null || days <= 0 || days > 7) {
              return 'Please enter a valid number of days (1-7)';
            }
            return null;
          },
        ),
        MenuDropdownField(
          labelText: 'Fitness level',
          hintText: 'Select your fitness level',
          controller: controller.fitnessLevelController,
          options: HelperData.fitnessLevelOptions,
          validator: (value) => value == null || value.trim().isEmpty
              ? 'Select your fitness level'
              : null,
        ),
        if (controller.onboardingGoals.isEmpty)
          MenuDropdownField(
            labelText: 'Primary goal',
            hintText: 'Select your goal',
            controller: controller.primaryGoalController,
            options: HelperData.goalOptions,
            validator: (value) =>
                value == null || value.trim().isEmpty ? 'Choose a goal' : null,
          ),
        if (controller.heightController.text.isEmpty ||
            controller.weightController.text.isEmpty) ...[
          MenuDropdownField(
            labelText: 'Height',
            hintText: 'Select height',
            controller: controller.heightController,
            options: HelperData.heightOptions,
            validator: (value) =>
                value == null || value.trim().isEmpty ? 'Select height' : null,
          ),
          MenuDropdownField(
            labelText: 'Weight',
            hintText: 'Select weight',
            controller: controller.weightController,
            options: HelperData.weightOptions,
            validator: (value) =>
                value == null || value.trim().isEmpty ? 'Select weight' : null,
          ),
        ],
        DatePickerField(
          controller: controller.dateOfBirthController,
          initialDate: controller.selectedDateOfBirth,
          onDateChanged: (value) => controller.selectedDateOfBirth = value,
          validator: (value) => value == null || value.trim().isEmpty
              ? 'Select date of birth'
              : null,
        ),
        DynamicFieldListWidget(
          title: 'Injuries',
          onChanged: controller.setInjuries,
        ),
        const OnboardingQuote(),
      ],
    );
  }
}
