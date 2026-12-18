import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:image_picker/image_picker.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/core/helpers/image_crop_helper.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/utils/constants/image_path.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/tenant_image.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/widgets/custom_network_image.dart';

enum _Choice { camera, library, remove }

class MemberHomeAvatar extends StatefulWidget {
  const MemberHomeAvatar({super.key});
  @override
  State<MemberHomeAvatar> createState() => _MemberHomeAvatarState();
}

class _MemberHomeAvatarState extends State<MemberHomeAvatar> {
  bool _editing = false;

  Future<void> _edit() async {
    final profile = ProfileController.to;
    if (_editing || profile.updateLoadingState == LoadingState.loading) return;
    final id = profile.userData?.sId;
    if (id == null || id.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Refresh your profile and try again.')),
      );
      return;
    }
    bool current() =>
        mounted &&
        !profile.isClosed &&
        identical(ProfileController.to, profile) &&
        profile.userData?.sId == id;
    setState(() => _editing = true);
    try {
      final hasPhoto = (profile.userData?.profilePicture ?? '')
          .trim()
          .isNotEmpty;
      final accent = TenantBrandService.to.primaryColor;
      final choice = await showModalBottomSheet<_Choice>(
        context: context,
        useSafeArea: true,
        backgroundColor: Colors.white,
        showDragHandle: true,
        builder: (sheet) => SafeArea(
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  hasPhoto ? 'Replace profile photo' : 'Add profile photo',
                  style: Theme.of(sheet).textTheme.titleMedium,
                ),
                ListTile(
                  leading: Icon(Icons.photo_camera_outlined, color: accent),
                  title: const Text('Take a photo'),
                  onTap: () => Navigator.pop(sheet, _Choice.camera),
                ),
                ListTile(
                  leading: Icon(Icons.photo_library_outlined, color: accent),
                  title: const Text('Choose from library'),
                  onTap: () => Navigator.pop(sheet, _Choice.library),
                ),
                if (hasPhoto)
                  ListTile(
                    leading: const Icon(Icons.delete_outline),
                    title: const Text('Remove photo'),
                    onTap: () => Navigator.pop(sheet, _Choice.remove),
                  ),
                TextButton(
                  onPressed: () => Navigator.pop(sheet),
                  child: const Text('Cancel'),
                ),
              ],
            ),
          ),
        ),
      );
      if (choice == null || !current()) return;
      File? photo;
      if (choice != _Choice.remove) {
        final picked = await ImagePicker().pickImage(
          source: choice == _Choice.camera
              ? ImageSource.camera
              : ImageSource.gallery,
          maxWidth: 2048,
          maxHeight: 2048,
          requestFullMetadata: false,
        );
        if (picked == null || !current()) return;
        photo = await ImageCropHelper.cropImage(
          imagePath: picked.path,
          config: ImageCropHelper.profilePicture,
          accentColor: accent,
        );
        if (photo == null || !current()) return;
      }
      if (!mounted) return;
      final preview = photo;
      final confirm = await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: Text(
            preview == null ? 'Remove profile photo?' : 'Profile photo',
          ),
          content: preview == null
              ? const Text('Your dashboard will show the default logo again.')
              : Center(
                  heightFactor: 1,
                  child: ClipOval(
                    child: Image.file(
                      preview,
                      width: 144,
                      height: 144,
                      fit: BoxFit.cover,
                      cacheWidth: 576,
                    ),
                  ),
                ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: const Text('Cancel'),
            ),
            TextButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: Text(preview == null ? 'Remove' : 'Save photo'),
            ),
          ],
        ),
      );
      if (confirm != true ||
          !current() ||
          profile.updateLoadingState == LoadingState.loading)
        return;
      if (photo == null) {
        await profile.updateProfile(
          updates: const {'profilePicture': null},
          popOnSuccess: false,
        );
      } else {
        await profile.uploadProfilePicture(photo);
      }
    } catch (_) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Couldn’t edit your photo. Check camera or photo access and try again.',
            ),
          ),
        );
    } finally {
      if (mounted) setState(() => _editing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final controller = ProfileController.to;
    return ValueListenableBuilder(
      valueListenable: EnterpriseService.instance.active,
      builder: (context, _, __) => Obx(
        () => MemberAvatarFace(
          size: 44.r.clamp(44.0, 52.0).toDouble(),
          gymLogo: TenantBrandService.to.logoAssetPath,
          photo: controller.userData?.profilePicture,
          onEdit: _edit,
          saving:
              _editing && controller.updateLoadingState == LoadingState.loading,
        ),
      ),
    );
  }
}

class MemberAvatarFace extends StatelessWidget {
  const MemberAvatarFace({
    super.key,
    required this.size,
    required this.gymLogo,
    required this.photo,
    required this.onEdit,
    this.saving = false,
  });
  final double size;
  final String? gymLogo, photo;
  final VoidCallback onEdit;
  final bool saving;

  @override
  Widget build(BuildContext context) {
    final source = gymLogo?.trim() ?? '';
    final logo = TenantImage(
      source.isEmpty ? ImagePath.adminLogo : source,
      fit: BoxFit.contain,
    );
    final hasPhoto = (photo ?? '').trim().isNotEmpty;
    return SizedBox.square(
      dimension: size,
      child: Stack(
        children: [
          Positioned.fill(
            child: DecoratedBox(
              decoration: const BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
              ),
              child: hasPhoto
                  ? CustomNetworkImage(
                      imageUrl: photo,
                      width: size,
                      height: size,
                      boxShape: BoxShape.circle,
                      fit: BoxFit.cover,
                      fallbackAsset: logo,
                    )
                  : logo,
            ),
          ),
          Positioned(
            right: 0,
            bottom: 0,
            child: Semantics(
              button: true,
              label: 'Edit profile photo',
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: onEdit,
                child: SizedBox.square(
                  dimension: size * .58,
                  child: Align(
                    alignment: Alignment.bottomRight,
                    child: Container(
                      width: size * .38,
                      height: size * .38,
                      decoration: BoxDecoration(
                        color: const Color(0xFFFF8500),
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 1),
                      ),
                      child: saving
                          ? const Padding(
                              padding: EdgeInsets.all(3),
                              child: CircularProgressIndicator(
                                strokeWidth: 1.5,
                                color: Colors.white,
                              ),
                            )
                          : Icon(
                              Icons.add_rounded,
                              color: Colors.white,
                              size: size * .30,
                            ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
