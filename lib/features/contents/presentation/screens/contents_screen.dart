import 'package:pler_to_pler_app/features/contents/core/workout_tutorial.dart';
import 'package:pler_to_pler_app/features/community/data/models/user_post_model.dart';
import 'dart:developer';
import 'package:pler_to_pler_app/features/community/presentation/screens/community_forum.dart';

import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/constants/app_constants.dart';
import 'package:pler_to_pler_app/core/services/cache_service.dart';
import 'package:pler_to_pler_app/core/services/video_playback_manager.dart';
import 'package:pler_to_pler_app/features/contents/core/content_media_resolver.dart';
import 'package:pler_to_pler_app/features/contents/data/models/content_model.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';
import 'package:video_player/video_player.dart';
import 'package:pler_to_pler_app/core/widgets/video_playback_visibility.dart';

// ═══════════════════════════════════════════════════════════════════════════════
// Community discussions and Feed (public and assigned trainer videos).
// Playback follows the selected tab, current route, and app lifecycle. The
// IndexedStack keeps this screen mounted even when another tab is selected.
// ═══════════════════════════════════════════════════════════════════════════════

class _FeedVideo {
  final String title;
  final String? videoUrl;
  final String? thumbnailUrl;
  final int? durationSeconds;
  final String? fallbackUrl;
  const _FeedVideo({required this.title, this.videoUrl, this.thumbnailUrl, this.durationSeconds, this.fallbackUrl});
}

/// GET helper. The session token lives in Hive via CacheService — this used to
/// read SharedPreferences('accessToken'), which the login flow never writes, so
/// every feed request went out unauthenticated.
Future<Response> _get(String path) async {
  String? token;
  try {
    token = Get.find<CacheService>().get<String>(AppConstants.accessToken);
  } catch (_) {
    token = null;
  }
  final connect = GetConnect();
  return connect.get(
    '${ApiUrls.baseUrl}$path',
    headers: {
      'Content-Type': 'application/json',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    },
  );
}

class ContentsScreen extends StatefulWidget {
  const ContentsScreen({super.key});

  @override
  State<ContentsScreen> createState() => _ContentsScreenState();
}

class _ContentsScreenState extends State<ContentsScreen> {
  int _tab = 0; // 0 = Community, 1 = Feed
  final PageController _pageCtrl = PageController(keepPage: false);

  bool _loading = true;
  final List<_FeedVideo> _videos = []; // Never seed the workout feed with short exercise demos.
  List<UserPostModel> _posts = const [];
  int _postRequest = 0;

  /// Index of the page currently centred in the pager. Only this page plays.
  int _currentPage = 0;

  /// Whether this screen is on screen right now. Drives the manager's module
  /// gate, and is passed down so pages re-evaluate when the tab comes back.
  bool _visible = false;

  VideoPlaybackManager? get _vpm =>
      Get.isRegistered<VideoPlaybackManager>()
          ? Get.find<VideoPlaybackManager>()
          : null;

  @override
  void initState() {
    super.initState();
    _loadFeed();
    communityPostRevision.addListener(_onPublished);
    _refreshPosts();
  }

  void _onPublished() {
    setState(() {
      _tab = 0;
      _currentPage = 0;
    });
    _vpm?.exitVideoModule();
    _refreshPosts();
  }

  void _showPost(UserPostModel post) {
    final i = _posts.indexOf(post);
    if (i < 0) return;
    final index = i + (i < _videos.length ? i : _videos.length);
    _switchTab(1);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _pageCtrl.hasClients) {
        _pageCtrl.jumpToPage(index);
      }
    });
  }

  Future<void> _refreshPosts() async {
    final request = ++_postRequest;
    try {
      final response = await _get(ApiUrls.userPost);
      if (!mounted || request != _postRequest || response.statusCode != 200) return;
      final posts = response.body['data']['posts'];
      if (posts is! List) return;
      final published = posts.whereType<Map>()
          .map((row) => UserPostModel.fromJson(Map<String, dynamic>.from(row)))
          .where((post) => post.id.isNotEmpty && (post.afterImageUrl.isNotEmpty ||
              post.beforeImageUrl.isNotEmpty || post.videoUrl.isNotEmpty ||
              (post.caption ?? '').trim().isNotEmpty))
          .toList();
      setState(() => _posts = published);
    } catch (_) {
      // A photo request must never block playback of the video feed.
      log('Unable to refresh community photos');
    }
  }

  Future<void> _loadFeed() async {
    try {
      final response = await _get('/content/feed?type=full-workouts&limit=50');
      if (response.statusCode == 200 && response.body is Map) {
        final data = (response.body as Map)['data'];
        if (data is Map) {
          List<_FeedVideo> parse(dynamic list) {
            if (list is! List) return const [];
            return list.whereType<Map>().map((raw) {
              final content = ContentModel.fromJson(
                Map<String, dynamic>.from(raw),
              );
              final videoUrl = ContentMediaResolver.resolveVideoUrl(content);
              final thumbnailUrl =
                  ContentMediaResolver.resolveThumbnailUrl(content);
              return _FeedVideo(
                title: content.title ?? 'Workout',
                videoUrl: videoUrl.isEmpty ? null : videoUrl,
                thumbnailUrl: thumbnailUrl.isEmpty ? null : thumbnailUrl,
                durationSeconds: content.durationSeconds,
                fallbackUrl: ContentMediaResolver.resolveUrl(content.videoUrl),
              );
            }).toList();
          }
          if (!mounted) return;
          setState(() {
            final seen = <String>{};
            final remote = [...parse(data['trainer']), ...parse(data['community'])];
            // Prefer approximately 18-minute and longer sessions, not exercise clips.
            remote.sort((a, b) => (b.durationSeconds ?? 0).compareTo(a.durationSeconds ?? 0));
            _videos
              ..clear()
              ..addAll(remote.where((video) => video.videoUrl != null &&
                  (video.durationSeconds == null || video.durationSeconds == 0 || video.durationSeconds! >= 900) &&
                  seen.add(video.videoUrl!)));
            _loading = false;
          });
          return;
        }
      }
    } catch (e) {
      log('feed load error: $e');
    }
    if (mounted) setState(() => _loading = false);
  }


  void _switchTab(int tab) {
    if (tab == _tab) return;
    if (tab == 0) _refreshPosts();
    setState(() {
      _tab = tab;
      _currentPage = 0;
    });
    if (_visible && tab == 1) {
      _vpm?.enterVideoModule();
    } else {
      _vpm?.exitVideoModule();
    }
  }

  void _onVisibilityChanged(bool visible) {
    if (visible == _visible) return;
    if (visible && _tab == 0) _refreshPosts();

    final manager = _vpm;
    if (visible && _tab == 1) {
      manager?.enterVideoModule();
    } else {
      manager?.exitVideoModule();
    }
    if (mounted) setState(() => _visible = visible);
  }

  @override
  void dispose() {
    communityPostRevision.removeListener(_onPublished);
    _pageCtrl.dispose();
    _vpm?.exitVideoModule();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final items = <Object>[
      for (var i = 0; i < _posts.length || i < _videos.length; i++) ...[
        if (i < _posts.length) _posts[i],
        if (i < _videos.length) _videos[i],
      ],
    ];
    return VideoPlaybackVisibility(
      onVisibilityChanged: _onVisibilityChanged,
      child: Scaffold(
        backgroundColor: Colors.black,
        body: Stack(
          children: [
            // ── Full-screen vertical video pager ──────────────────────────
            if (_tab == 0)
              Positioned.fill(child: CommunityForum(
                publicPosts: _posts,
                onOpen: _showPost,
                onRefreshPosts: _refreshPosts,
                active: _visible,
              ))
            else if (_loading && items.isEmpty)
              const Center(child: CircularProgressIndicator(color: Colors.white))
            else if (items.isEmpty)
              Center(
                child: Padding(
                  padding: EdgeInsets.symmetric(horizontal: 32.w),
                  child: Text(
                    'No posts available yet.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Colors.white70,
                      fontSize: 15.sp,
                      height: 1.6,
                    ),
                  ),
                ),
              )
            else
              PageView.builder(
                controller: _pageCtrl,
                scrollDirection: Axis.vertical,
                itemCount: items.length,
                onPageChanged: (i) => setState(() => _currentPage = i),
                itemBuilder: (ctx, i) {
                  final item = items[i];
                  if (item is UserPostModel) {
                    if (item.videoUrl.isEmpty) return _PhotoPage(post: item);
                    return _VideoPage(
                      key: ValueKey(item.id),
                      video: _FeedVideo(title: item.caption ?? '', videoUrl: item.videoUrl),
                      isActive: i == _currentPage && _visible,
                    );
                  }
                  final video = item as _FeedVideo;
                  return _VideoPage(
                    key: ValueKey(video.videoUrl),
                    video: video,
                    requireFullWorkout: true,
                    isActive: i == _currentPage && _visible,
                  );
                },
              ),

            // ── Top pill tabs ─────────────────────────────────────────────
            Positioned(
              top: MediaQuery.of(context).padding.top + 12,
              left: 0,
              right: 0,
              child: Center(
                child: FittedBox(fit: BoxFit.scaleDown, child: Container(
                  padding: EdgeInsets.all(3.r),
                  decoration: BoxDecoration(
                    color: _tab == 0
                        ? const Color(0xFFEDECF2)
                        : const Color(0xff252629),
                    borderRadius: BorderRadius.circular(24.r),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _pill('Community', 0),
                      _pill('Feed', 1),
                    ],
                  ),
                )),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _pill(String label, int index) {
    final active = _tab == index;
    return GestureDetector(
      onTap: () => _switchTab(index),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: EdgeInsets.symmetric(horizontal: 18.w, vertical: 8.h),
        decoration: BoxDecoration(
          color: active ? Colors.white : Colors.transparent,
          borderRadius: BorderRadius.circular(20.r),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: active
                ? Colors.black87
                : (_tab == 0 ? Colors.black54 : Colors.white70),
            fontSize: 12.sp,
            fontWeight: active ? AppFontWeight.section : AppFontWeight.emphasis,
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Single full-screen video page
// ─────────────────────────────────────────────────────────────────────────────
class _VideoPage extends StatefulWidget {
  final _FeedVideo video;

  /// True only for the centred page of a visible feed. Everything else stays
  /// paused and muted, however many pages the PageView has built.
  final bool isActive;
  final bool requireFullWorkout;

  const _VideoPage({
    super.key,
    required this.video,
    required this.isActive,
    this.requireFullWorkout = false,
  });

  @override
  State<_VideoPage> createState() => _VideoPageState();
}

class _VideoPageState extends State<_VideoPage> {
  VideoPlayerController? _ctrl;
  bool _ready = false;
  bool _failed = false;
  bool _tapped = false;
  int _initializationId = 0;

  /// Set when the user explicitly pauses, so becoming active again does not
  /// override their choice.
  bool _userPaused = false;

  VideoPlaybackManager? get _vpm =>
      Get.isRegistered<VideoPlaybackManager>()
          ? Get.find<VideoPlaybackManager>()
          : null;

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void didUpdateWidget(covariant _VideoPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isActive != oldWidget.isActive) {
      _userPaused = false;
      _syncPlayback();
    }
  }

  Future<void> _init() async {
    final initializationId = ++_initializationId;
    final url = widget.video.videoUrl;
    if (url == null || url.isEmpty) {
      if (mounted) setState(() => _failed = true);
      return;
    }

    final candidates = <String>{url, if (widget.video.fallbackUrl?.isNotEmpty == true) widget.video.fallbackUrl!};
    for (final source in candidates) {
      if (!mounted || initializationId != _initializationId) return;
      VideoPlayerController? controller;
      try {
        controller = WorkoutTutorial.player(source);
        await controller.initialize().timeout(const Duration(seconds: 35));
        if (!mounted || initializationId != _initializationId) {
          await controller.dispose();
          return;
        }
        if (widget.requireFullWorkout && controller.value.duration < const Duration(minutes: 15)) {
          throw const FormatException('Full workout video unavailable');
        }
        await controller.setLooping(!widget.requireFullWorkout);
        if (!mounted || initializationId != _initializationId) {
          await controller.dispose();
          return;
        }
        _ctrl = controller;
        setState(() { _ready = true; _failed = false; });
        _syncPlayback();
        return;
      } catch (error) {
        log('Video initialization failed: ${error.runtimeType}');
        if (controller != null) {
          try { await controller.dispose(); } catch (_) {}
        }
      }
    }
    if (mounted && initializationId == _initializationId) {
      setState(() { _ready = false; _failed = true; });
    }
  }

  /// Single place that decides whether this page's player should be running.
  /// Routing through the manager rather than calling play() directly is what
  /// enforces one-player-at-a-time and the module gate.
  void _syncPlayback() {
    final controller = _ctrl;
    final manager = _vpm;
    if (controller == null || !controller.value.isInitialized) return;

    if (widget.isActive && !_userPaused) {
      if (manager != null) {
        manager.play(controller);
      } else {
        controller.play();
      }
    } else {
      controller.pause();
    }
  }

  @override
  void dispose() {
    _initializationId++;
    final controller = _ctrl;
    if (controller != null) {
      _vpm?.unregisterPlayer(controller);
      controller.dispose();
    }
    super.dispose();
  }

  void _togglePlay() {
    final controller = _ctrl;
    if (controller == null || !controller.value.isInitialized) return;
    setState(() {
      _tapped = true;
      if (controller.value.isPlaying) {
        _userPaused = true;
        controller.pause();
      } else {
        _userPaused = false;
        _vpm?.play(controller) ?? controller.play();
      }
    });
    Future.delayed(const Duration(milliseconds: 600), () {
      if (mounted) setState(() => _tapped = false);
    });
  }

  void _retry() {
    if (!_failed) return;
    setState(() {
      _failed = false;
      _ready = false;
    });
    _init();
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: _failed ? _retry : _togglePlay,
      child: Stack(
        fit: StackFit.expand,
        children: [
          // Thumbnail while video loads
          if (widget.video.thumbnailUrl != null && !_ready)
            Image.network(
              widget.video.thumbnailUrl!,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) =>
                  const ColoredBox(color: Colors.black),
            )
          else if (!_ready)
            const ColoredBox(color: Colors.black),

          // Video
          if (_ready && _ctrl != null)
            FittedBox(
              fit: WorkoutTutorial.fromUrl(widget.video.videoUrl) == null
                  ? BoxFit.cover
                  : BoxFit.contain,
              child: SizedBox(
                width: _ctrl!.value.size.width,
                height: _ctrl!.value.size.height,
                child: VideoPlayer(_ctrl!),
              ),
            ),

          // Loading or terminal failure state. A bad item remains swipeable
          // and never blanks the rest of the feed.
          if (!_ready && !_failed)
            const Center(
              child: CircularProgressIndicator(color: Colors.white54),
            )
          else if (_failed)
            const Center(
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 32),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.videocam_off_outlined,
                        color: Colors.white54, size: 42),
                    SizedBox(height: 12),
                    Text(
                      'Video unavailable — tap to retry or swipe for the next workout.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.white70, fontSize: 14),
                    ),
                  ],
                ),
              ),
            ),

          // Pause/play icon flash on tap
          if (_tapped)
            Center(
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: const BoxDecoration(
                  color: Colors.black45,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  _ctrl?.value.isPlaying ?? false
                      ? Icons.play_arrow_rounded
                      : Icons.pause_rounded,
                  color: Colors.white,
                  size: 48,
                ),
              ),
            ),

          // Title overlay at bottom
          Positioned(
            left: 16,
            right: 80,
            bottom: 100,
            child: Text(
              widget.video.title,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 15,
                fontWeight: AppFontWeight.label,
                shadows: [Shadow(blurRadius: 8, color: Colors.black87)],
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}

class _PhotoPage extends StatelessWidget {
  const _PhotoPage({required this.post});
  final UserPostModel post;

  @override
  Widget build(BuildContext context) {
    final caption = post.caption?.trim() ?? '';
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.only(top: 68, bottom: 84),
        child: Column(children: [
          for (final url in [post.beforeImageUrl, post.afterImageUrl])
            if (url.isNotEmpty)
              Expanded(
                child: Image.network(
                  url.contains('/api/v1/content/video-stream/user-posts/')
                      ? '${ApiUrls.baseUrl}/content/video-stream/user-posts/${url.split('/user-posts/').last}'
                      : url,
                  width: double.infinity,
                  fit: BoxFit.contain,
                  errorBuilder: (_, __, ___) => const Center(
                    child: Text('Photo unavailable', style: TextStyle(color: Colors.white)),
                  ),
                ),
              ),
          if (post.beforeImageUrl.isEmpty && post.afterImageUrl.isEmpty)
            Expanded(child: Center(child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Text(caption, style: const TextStyle(fontSize: 18, color: Colors.white)),
            )))
          else if (caption.isNotEmpty)
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text(caption, maxLines: 3, overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Colors.white, height: 1.4)),
            ),
        ]),
      ),
    );
  }
}
