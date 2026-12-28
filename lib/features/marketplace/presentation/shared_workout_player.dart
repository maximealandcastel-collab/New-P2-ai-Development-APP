import 'dart:async';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../data/marketplace_models.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';

class SharedWorkoutPlayer extends StatefulWidget {
  const SharedWorkoutPlayer({super.key, required this.title, required this.segments, required this.reload, this.minimumVideoSeconds = 0, this.fallbackVideoUrl});
  final int minimumVideoSeconds;
  final Uri? fallbackVideoUrl;
  final Future<List<WorkoutSegment>> Function() reload;
  final String title;
  final List<WorkoutSegment> segments;

  @override
  State<SharedWorkoutPlayer> createState() => _PlayerState();
}

class _PlayerState extends State<SharedWorkoutPlayer> with WidgetsBindingObserver {
  int index = 0;
  int epoch = 0;
  bool paused = false, loading = true, failed = false, finished = false;
  VideoPlayerController? video;
  final audio = <VideoPlayerController>[];
  final clock = Stopwatch();
  Timer? timer;
  late List<WorkoutSegment> playlist = widget.segments;
  WorkoutSegment get current => playlist[index];
  String? failure;

  Future<void> _retry() async {
    if (loading) return;
    final token = ++epoch;
    setState(() { failed = false; loading = true; });
    try {
      final fresh = await widget.reload();
      if (!mounted || token != epoch) return;
      if (!sameWorkoutSequence(playlist, fresh)) index = 0;
      playlist = fresh;
      failure = null;
      await _open();
    } catch (_) {
      if (!mounted || token != epoch) return;
      failure = 'Unable to refresh this workout. Check your connection and training access.';
      _error(token);
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _open();
  }

  void _clear() {
    epoch++;
    timer?.cancel();
    clock.stop();
    clock.reset();
    video?.dispose();
    video = null;
    for (final track in audio) {
      track.dispose();
    }
    audio.clear();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _clear();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed && !paused && !finished) _toggle();
  }

  VideoPlayerController _controller(Uri uri) => VideoPlayerController.networkUrl(
    uri, videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true));

  Future<void> _cue(Uri url, int token) async {
    final track = _controller(url);
    audio.add(track);
    try {
      await track.initialize().timeout(const Duration(seconds: 12));
      if (mounted && epoch == token && !paused) await track.play();
    } catch (_) {
      // Optional voice instructions should not stop the exercise.
    }
  }

  void _error(int token) {
    if (!mounted || token != epoch) return;
    _clear();
    setState(() { failed = true; loading = false; });
  }

  Future<void> _open() async {
    _clear();
    final token = epoch;
    final segment = current;
    setState(() { loading = true; failed = false; });
    try {
      if (segment.url != null) {
        var player = _controller(segment.url!);
        video = player;
        try {
          await player.initialize().timeout(const Duration(seconds: 35));
          if (widget.minimumVideoSeconds > 0 && player.value.duration.inSeconds < widget.minimumVideoSeconds) {
            throw const FormatException('Video is shorter than a full workout');
          }
        } catch (_) {
          final fallback = widget.fallbackVideoUrl;
          if (!mounted || token != epoch) return;
          if (fallback == null || fallback == segment.url) rethrow;
          await player.dispose();
          if (!mounted || token != epoch) return;
          player = _controller(fallback);
          video = player;
          await player.initialize().timeout(const Duration(seconds: 35));
          if (widget.minimumVideoSeconds > 0 && player.value.duration.inSeconds < widget.minimumVideoSeconds) {
            throw const FormatException('Video is shorter than a full workout');
          }
        }
        if (!mounted || token != epoch) return;
        await player.setLooping(segment.loop);
        if (!mounted || token != epoch) return;
        if (!paused) await player.play();
      }
      if (!mounted || token != epoch) return;
      setState(() => loading = false);
      if (!paused) clock.start();
      final cues = [...segment.cues];
      DateTime? bufferingSince;
      timer = Timer.periodic(const Duration(milliseconds: 200), (_) {
        if (!mounted || epoch != token || paused) return;
        final value = video?.value;
        if (value?.hasError == true) { _error(token); return; }
        if (value?.isBuffering == true && value?.isCompleted != true) {
          clock.stop();
          bufferingSince ??= DateTime.now();
          if (DateTime.now().difference(bufferingSince!) > const Duration(seconds: 25)) {
            _error(token);
          }
          return;
        }
        bufferingSince = null;
        clock.start();
        final elapsed = clock.elapsedMilliseconds / 1000;
        for (final cue in cues.toList()) {
          if (cue.delay <= elapsed) {
            cues.remove(cue);
            _cue(cue.url, token);
          }
        }
        if ((segment.seconds > 0 && elapsed >= segment.seconds) ||
            (segment.seconds <= 0 && value?.isCompleted == true)) {
          if (index + 1 < playlist.length) {
            index++;
            _open();
          } else {
            _clear();
            setState(() => finished = true);
          }
        } else if (segment.seconds > 0) {
          setState(() {});
        }
      });
    } catch (error) {
      if (error is FormatException) failure = 'This video is not a complete workout session.';
      _error(token);
    }
  }

  void _toggle() {
    setState(() => paused = !paused);
    if (paused) clock.stop();
    for (final player in [if (video != null) video!, ...audio]) {
      if (!player.value.isInitialized || player.value.isCompleted) continue;
      if (paused) {
        player.pause();
      } else {
        player.play();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    final remaining = current.seconds - clock.elapsed.inSeconds;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(child: ListView(padding: const EdgeInsets.all(18), children: [
        LinearProgressIndicator(value: finished ? 1 : index / playlist.length, color: accent),
        const SizedBox(height: 20),
        Text(finished ? 'Workout video complete' : current.title,
            style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 16),
        if (finished)
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Done'))
        else if (failed) ...[
          Text(failure ?? 'Video unavailable. Retry to refresh the workout links.'),
          TextButton(onPressed: _retry, child: const Text('Retry')),
        ] else if (loading)
          Center(child: CircularProgressIndicator(color: accent))
        else ...[
          if (video != null)
            ClipRRect(borderRadius: BorderRadius.circular(18),
              child: AspectRatio(aspectRatio: video!.value.aspectRatio, child: VideoPlayer(video!))),
          const SizedBox(height: 24),
          if (remaining > 0)
            Text('$remaining s', textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineMedium),
          TextButton.icon(onPressed: _toggle, icon: Icon(paused ? Icons.play_arrow : Icons.pause),
            label: Text(paused ? 'Resume' : 'Pause')),
        ],
      ])),
    );
  }
}

bool sameWorkoutSequence(List<WorkoutSegment> before, List<WorkoutSegment> after) {
  if (before.length != after.length) return false;
  for (var i = 0; i < before.length; i++) {
    final a = before[i], b = after[i];
    if (a.title != b.title || a.seconds != b.seconds || a.loop != b.loop ||
        a.url?.path != b.url?.path) return false;
  }
  return true;
}
