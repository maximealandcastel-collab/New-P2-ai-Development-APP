import 'dart:io';

import 'post_composer_style.dart';

import 'package:file_picker/file_picker.dart';

import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart' hide FormData, MultipartFile;
import 'package:image_picker/image_picker.dart';
import 'package:pler_to_pler_app/features/community/data/models/user_post_model.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/services/api_service.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/features/bottom_nav_bar/presentation/controller/bottom_nav_bar_controller.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';
import 'package:video_player/video_player.dart';

enum P2PPostRole { user, trainer, gymAdmin }

/// The role and destination are data, while the composer layout is shared.
class P2PPostComposerConfig {
  const P2PPostComposerConfig({
    this.role = P2PPostRole.user,
    this.destination = '/api/v1${ApiUrls.userPost}',
  });

  final P2PPostRole role;
  final String destination;
}

/// Compatibility entry for existing navigation and the old before/after route.
class PostPhotoVideoScreen extends StatelessWidget {
  const PostPhotoVideoScreen({super.key, this.config = const P2PPostComposerConfig()});

  final P2PPostComposerConfig config;

  @override
  Widget build(BuildContext context) => P2PPostComposer(config: config);
}

class P2PPostComposer extends StatefulWidget {
  const P2PPostComposer({super.key, required this.config});

  final P2PPostComposerConfig config;

  @override
  State<P2PPostComposer> createState() => _P2PPostComposerState();
}

class _P2PPostComposerState extends State<P2PPostComposer> {
  final _picker = ImagePicker();
  final _caption = TextEditingController();
  File? _photo;
  File? _video;
  VideoPlayerController? _videoPreview;
  String? _tag;
  String? _location;
  String? _workout;
  bool _posting = false;
  int _topic = 0;
  static const _topics = ['General', 'Workout', 'Progress', 'Nutrition', 'Mindset'];
  static const _topicIcons = [Icons.grid_view_rounded, Icons.fitness_center_rounded,
    Icons.bar_chart_rounded, Icons.apple_outlined, Icons.spa_outlined];

  @override
  void dispose() {
    _caption.dispose();
    _videoPreview?.dispose();
    super.dispose();
  }

  void _message(String title, String body) {
    Get.snackbar(title, body, snackPosition: SnackPosition.BOTTOM);
  }

  Future<void> _pickPhoto(ImageSource source) async {
    try {
      final picked = await _picker.pickImage(
        source: source, requestFullMetadata: false,
      );
      if (picked == null || !mounted) return;
      final file = File(picked.path);
      final previous = _videoPreview;
      setState(() {
        _photo = file;
        _video = null;
        _videoPreview = null;
      });
      await previous?.dispose();
    } catch (_) {
      if (mounted) _message('Photo unavailable', 'Please try choosing the photo again.');
    }
  }

  Future<void> _pickVideo() async {
    try {
      final picked = await _picker.pickVideo(source: ImageSource.gallery);
      if (picked != null && mounted && !_posting) await _selectVideo(File(picked.path));
    } catch (_) {
      if (mounted) _message('Video unavailable', 'Choose an existing video from your library.');
    }
  }

  Future<void> _pickFile() async {
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom, allowedExtensions: ['jpg', 'jpeg', 'png', 'mp4', 'mov'],
      );
      final path = result?.files.single.path;
      if (path == null || !mounted || _posting) return;
      final file = File(path);
      if (RegExp(r'\.(mp4|mov)$', caseSensitive: false).hasMatch(path)) {
        await _selectVideo(file);
      } else {
        final previous = _videoPreview;
        setState(() { _photo = file; _video = null; _videoPreview = null; });
        await previous?.dispose();
      }
    } catch (_) {
      if (mounted) _message('File unavailable', 'Choose a supported photo or video.');
    }
  }

  Future<void> _selectVideo(File file) async {
    final preview = VideoPlayerController.file(file);
    try {
      await preview.initialize();
    } catch (_) {
      await preview.dispose();
      rethrow;
    }
    if (!mounted || _posting) {
      await preview.dispose();
      return;
    }
    final previous = _videoPreview;
    setState(() {
      _video = file;
      _photo = null;
      _videoPreview = preview;
    });
    await previous?.dispose();
  }

  Future<void> _editText({required String title, required ValueChanged<String?> save,
      String? initial, String hint = ''}) async {
    final input = TextEditingController(text: initial ?? '');
    try {
      final value = await showDialog<String>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(title),
          content: TextField(
            controller: input,
            autofocus: true,
            maxLength: 80,
            decoration: InputDecoration(hintText: hint),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Cancel')),
            TextButton(onPressed: () => Navigator.pop(dialogContext, input.text.trim()),
                child: const Text('Save')),
          ],
        ),
      );
      if (value != null && mounted) setState(() => save(value.isEmpty ? null : value));
    } finally {
      input.dispose();
    }
  }

  void _chooseWorkout() {
    final history = Get.isRegistered<ProfileController>()
        ? ProfileController.to.userData?.workoutHistory ?? const []
        : const [];
    final names = <String>[];
    for (final item in history) {
      if (item is! Map) continue;
      final label = (item['name'] ?? item['title'] ?? item['goal'])?.toString().trim();
      if (label != null && label.isNotEmpty && !names.contains(label)) names.add(label);
    }
    if (names.isEmpty) {
      _message('No workouts yet', 'Your saved workouts will appear here when available.');
      return;
    }
    showModalBottomSheet<void>(
      context: context,
      builder: (sheetContext) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(title: Text('Add workout')),
            for (final name in names.take(20))
              ListTile(
                title: Text(name),
                onTap: () {
                  setState(() => _workout = name);
                  Navigator.pop(sheetContext);
                },
              ),
            if (_workout != null)
              ListTile(
                title: const Text('Remove workout'),
                onTap: () {
                  setState(() => _workout = null);
                  Navigator.pop(sheetContext);
                },
              ),
          ],
        ),
      ),
    );
  }

  String get _postText {
    final parts = <String>[
      if (_caption.text.trim().isNotEmpty) _caption.text.trim(),
      if (_tag != null) '@${_tag!.replaceFirst(RegExp(r'^@'), '')}',
      if (_location != null) 'Location: $_location',
      if (_workout != null) 'Workout: $_workout',
      if (_topic != 0) '#${_topics[_topic]}',
    ];
    return parts.join('\n');
  }

  Future<void> _publish() async {
    if (_posting || (_photo == null && _video == null && _caption.text.trim().isEmpty)) return;
    if (_postText.length > 1600) {
      _message('Post is too long', 'Keep text and details within 1,600 characters.');
      return;
    }
    setState(() => _posting = true);
    try {
      final file = _video ?? _photo;
      final form = FormData.fromMap({
        'caption': _postText,
        if (file != null)
          (_video != null ? 'video' : 'afterImage'):
              await MultipartFile.fromFile(file.path, filename: file.uri.pathSegments.last),
      });
      final result = await Get.find<ApiService>().postFormData(
        widget.config.destination, formData: form,
      );
      final body = result.data;
      final data = body is Map ? body['data'] : null;
      final post = data is Map ? data['post'] : null;
      if (result.statusCode != 201 || body is! Map || body['success'] != true ||
          post is! Map || post['_id'] == null ||
          (_video != null && (post['videoUrl'] ?? '').toString().isEmpty) ||
          (_photo != null && (post['afterImageUrl'] ?? '').toString().isEmpty)) {
        if (mounted) _message('Post unconfirmed', 'Check Community before trying again.');
        return;
      }
      communityPostRevision.value++;
      if (!mounted) return;
      if (Get.isRegistered<BottomNavBarController>()) {
        BottomNavBarController.to.goToContentsTab();
      }
      if (mounted) {
        Get.back();
        _message('Posted', 'Your post is now live.');
      }
    } catch (_) {
      if (mounted) _message('Could not post',
          'Your draft is still here. Check your connection and try again.');
    } finally {
      if (mounted) setState(() => _posting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final orange = BrandColors.of(context).primary;
    final tenantTheme = TenantBrandService.to.activeBrand?.theme;
    final hasMedia = _photo != null || _video != null;
    final canPost = hasMedia || _caption.text.trim().isNotEmpty;
    return PearlScaffold(
      arc: PearlArc.upperRight,
      secondaryArc: PearlArc.lowerLeft,
      backgroundColor: P2PColors.surface,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        scrolledUnderElevation: 0,
        elevation: 0,
        leading: const BackButton(),
        title: const Text('Community',
            style: TextStyle(fontSize: 15, fontWeight: AppFontWeight.section)),
        centerTitle: true,
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('P2P COMMUNITY', style: TextStyle(
                    fontSize: 10, letterSpacing: 2.4, color: P2PColors.secondaryText)),
                  const SizedBox(height: 8),
                  Text.rich(TextSpan(children: [
                    const TextSpan(text: 'Create a '),
                    TextSpan(text: 'Post', style: TextStyle(color: orange)),
                  ]), style: const TextStyle(fontSize: 26, height: 1.1,
                    letterSpacing: -.65, fontWeight: FontWeight.w600, color: P2PColors.charcoal)),
                  const SizedBox(height: 7),
                  const Text('Share a workout, progress, or fitness moment.',
                    style: TextStyle(fontSize: 13, color: P2PColors.secondaryText)),
                  const SizedBox(height: 18),
                  PostCategoryChoices(labels: _topics, icons: _topicIcons, selected: _topic,
                    onSelected: _posting ? null : (index) => setState(() => _topic = index)),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: postComposerSurface(),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  TextField(
                    controller: _caption,
                    enabled: !_posting,
                    onChanged: (_) => setState(() {}),
                    maxLength: 1600,
                    maxLines: 6,
                    minLines: 3,
                    style: const TextStyle(fontSize: 14, color: P2PColors.charcoal),
                    decoration: InputDecoration(
                      counterStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w400),
                      hintText: 'What’s on your mind?',
                      hintStyle: const TextStyle(color: P2PColors.tertiaryText, fontSize: 13),
                      filled: true,
                      fillColor: Colors.white.withValues(alpha: .64),
                      contentPadding: const EdgeInsets.all(15),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(P2PRadius.card),
                        borderSide: const BorderSide(color: Colors.white70),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(P2PRadius.card),
                        borderSide: BorderSide(color: orange),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(child: _MediaChoice(
                        label: 'Photo', icon: Icons.photo_outlined,
                        onTap: _posting ? null : () => _pickPhoto(ImageSource.gallery),
                      )),
                      const SizedBox(width: 8),
                      Expanded(child: _MediaChoice(
                        label: 'Camera', icon: Icons.camera_alt_outlined,
                        onTap: _posting ? null : () => _pickPhoto(ImageSource.camera),
                      )),
                      const SizedBox(width: 8),
                      Expanded(child: _MediaChoice(
                        label: 'Video', icon: Icons.play_circle_outline,
                        onTap: _posting ? null : _pickVideo,
                      )),
                      const SizedBox(width: 8),
                      Expanded(child: _MediaChoice(label: 'File', icon: Icons.description_outlined,
                        onTap: _posting ? null : _pickFile)),
                    ],
                  ),
                  if (hasMedia) ...[
                    const SizedBox(height: 16),
                    _MediaPreview(
                      photo: _photo,
                      video: _videoPreview,
                      onRemove: _posting ? null : () {
                        final old = _videoPreview;
                        setState(() { _photo = null; _video = null; _videoPreview = null; });
                        old?.dispose();
                      },
                    ),
                  ],
                  const SizedBox(height: 16),
                  Material(
                    color: Colors.white.withValues(alpha: .56),
                    shape: RoundedRectangleBorder(
                      side: const BorderSide(color: Colors.white70),
                      borderRadius: BorderRadius.circular(P2PRadius.card),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      child: Column(
                        children: [
                          _DetailRow(icon: Icons.person_outline_rounded,
                            title: 'Tag people', value: _tag == null ? null : '@$_tag',
                            onTap: () => _editText(title: 'Mention someone',
                              hint: 'Username', initial: _tag,
                              save: (v) => _tag = v?.replaceFirst(RegExp(r'^@'), ''))),
                          _DetailRow(icon: Icons.location_on_outlined,
                            title: 'Add location', value: _location,
                            onTap: () => _editText(title: 'Add location',
                              hint: 'City or gym', initial: _location, save: (v) => _location = v)),
                          _DetailRow(icon: Icons.fitness_center_outlined,
                            title: 'Add workout', value: _workout, onTap: _chooseWorkout),
                          _DetailRow(icon: Icons.people_outline_rounded,
                            title: 'Visible to all community members', onTap: null),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Container(
                    constraints: const BoxConstraints(minHeight: 48),
                    width: double.infinity,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(P2PRadius.pill),
                      color: canPost ? null : const Color(0xFF665E59),
                      gradient: !canPost ? null : tenantTheme?.ctaGradient ?? const LinearGradient(
                        colors: [Color(0xFF191A20), Color(0xFF633119), Color(0xFFD96921)],
                      ),
                      boxShadow: const [BoxShadow(color: Color(0x1BBA5A1B),
                          blurRadius: 9, offset: Offset(0, 3))],
                    ),
                    child: Material(
                      color: Colors.transparent,
                      child: InkWell(
                        onTap: canPost && !_posting ? _publish : null,
                        borderRadius: BorderRadius.circular(P2PRadius.pill),
                        child: Center(
                          child: _posting
                              ? const SizedBox(width: 18, height: 18,
                                  child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                              : Row(mainAxisSize: MainAxisSize.min, children: [
                                  Flexible(
                                    child: Text(
                                      'Publish to Community',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        color: canPost ? Colors.white : Colors.white70,
                                        fontWeight: AppFontWeight.label,
                                        fontSize: 13,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Icon(Icons.send_outlined,
                                      color: canPost ? Colors.white : Colors.white60, size: 18),
                                ]),
                        ),
                      ),
                    ),
                  ),
                    ]),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _MediaChoice extends StatelessWidget {
  const _MediaChoice({required this.label, required this.icon,
      required this.onTap});
  final String label;
  final IconData icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Material(
        color: Colors.white.withValues(alpha: .6),
        borderRadius: BorderRadius.circular(17),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(17),
          child: Container(
            constraints: const BoxConstraints(minHeight: 64),
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
            decoration: BoxDecoration(
              border: Border.all(color: Colors.white70),
              borderRadius: BorderRadius.circular(17),
            ),
            child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              Icon(icon, color: P2PColors.charcoal, size: 21),
              const SizedBox(height: 8),
              Text(label, textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 11, height: 1.15,
                      fontWeight: AppFontWeight.label, color: P2PColors.charcoal)),
            ]),
          ),
        ),
      );
}

class _MediaPreview extends StatelessWidget {
  const _MediaPreview({required this.photo, required this.video,
      required this.onRemove});
  final File? photo;
  final VideoPlayerController? video;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) => Stack(children: [
        Container(
          width: double.infinity,
          height: photo == null ? 220 : null,
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * .55),
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(15),
              border: Border.all(color: P2PColors.border)),
          child: photo != null
              ? Image.file(photo!, fit: BoxFit.contain)
              : video != null && video!.value.isInitialized
                  ? GestureDetector(
                      onTap: () => video!.value.isPlaying ? video!.pause() : video!.play(),
                      child: Stack(fit: StackFit.expand, children: [
                        FittedBox(fit: BoxFit.contain,
                          child: SizedBox(width: video!.value.size.width,
                            height: video!.value.size.height, child: VideoPlayer(video!))),
                        const Center(child: Icon(Icons.play_circle_outline_rounded,
                            color: Colors.white, size: 36)),
                      ]),
                    )
                  : const SizedBox.shrink(),
        ),
        if (onRemove != null)
          Positioned(right: 5, top: 5, child: _PreviewAction(
            icon: Icons.close_rounded, label: 'Remove media', onTap: onRemove!)),
      ]);
}

class _PreviewAction extends StatelessWidget {
  const _PreviewAction({required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        button: true, label: label,
        child: Material(color: Colors.black54, shape: const CircleBorder(),
          child: InkWell(onTap: onTap, customBorder: const CircleBorder(),
            child: Padding(padding: const EdgeInsets.all(5),
              child: Icon(icon, size: 18, color: Colors.white))),
        ),
      );
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.icon, required this.title, this.value, required this.onTap});
  final IconData icon;
  final String title;
  final String? value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 52),
          decoration: const BoxDecoration(border: Border(
              bottom: BorderSide(color: P2PColors.border))),
          child: Row(children: [
            CircleAvatar(radius: 16, backgroundColor: const Color(0xFFF5F5F6),
                child: Icon(icon, color: P2PColors.charcoal, size: 18)),
            const SizedBox(width: 12),
            Expanded(child: Text(title, style: const TextStyle(fontSize: 13,
                color: P2PColors.charcoal))),
            if (value != null) Flexible(child: Text(value!, maxLines: 1,
                overflow: TextOverflow.ellipsis, style: const TextStyle(
                  fontSize: 12, color: P2PColors.secondaryText))),
            const SizedBox(width: 8),
            if (onTap != null) const Icon(Icons.chevron_right_rounded,
                size: 19, color: P2PColors.secondaryText),
          ]),
        ),
      );
}
