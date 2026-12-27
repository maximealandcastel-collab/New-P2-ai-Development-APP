import 'dart:async';

import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/features/contents/presentation/arguments/video_player_args.dart';
import 'package:video_player/video_player.dart';

class WorkoutVideoStep {
  const WorkoutVideoStep({
    required this.name,
    required this.sets,
    required this.reps,
    required this.rest,
    this.videoUrl,
  });

  final String name;
  final String sets;
  final String reps;
  final String rest;
  final String? videoUrl;
}

/// Plays the stored exercise demos in the generated session's order.
class WorkoutVideoGuideScreen extends StatefulWidget {
  const WorkoutVideoGuideScreen({
    super.key,
    required this.title,
    required this.steps,
  }) : assert(steps.length > 0);

  final String title;
  final List<WorkoutVideoStep> steps;

  static Future<void> open(
    BuildContext context, {
    required String title,
    required List<WorkoutVideoStep> steps,
  }) async {
    if (!steps.any((step) => VideoPlayerArgs.httpsUrl(step.videoUrl) != null)) {
      return;
    }
    await Navigator.of(context).push<void>(MaterialPageRoute(
      builder: (_) => WorkoutVideoGuideScreen(title: title, steps: steps),
    ));
  }

  @override
  State<WorkoutVideoGuideScreen> createState() => _WorkoutVideoGuideScreenState();
}

class _WorkoutVideoGuideScreenState extends State<WorkoutVideoGuideScreen>
    with WidgetsBindingObserver {
  VideoPlayerController? _player;
  int _index = 0;
  int _loadVersion = 0;
  bool _loading = false;
  bool _failed = false;
  bool _handledCompletion = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(_openStep(0));
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) {
      final player = _player;
      if (player != null && player.value.isInitialized) {
        unawaited(player.pause());
      }
    }
  }

  Future<void> _openStep(int index) async {
    if (!mounted || index < 0 || index >= widget.steps.length) return;
    final version = ++_loadVersion;
    final oldPlayer = _player;
    final url = VideoPlayerArgs.httpsUrl(widget.steps[index].videoUrl);

    setState(() {
      _player = null;
      _index = index;
      _loading = url != null;
      _failed = false;
      _handledCompletion = false;
    });
    oldPlayer?.removeListener(_onPlayback);
    await oldPlayer?.dispose();
    if (!mounted || version != _loadVersion || url == null) return;

    final player = VideoPlayerController.networkUrl(Uri.parse(url));
    _player = player;
    try {
      await player.initialize();
      if (!mounted || version != _loadVersion) return;
      player.addListener(_onPlayback);
      setState(() => _loading = false);
      final lifecycle = WidgetsBinding.instance.lifecycleState;
      if (lifecycle == null || lifecycle == AppLifecycleState.resumed) {
        await player.play();
      }
    } catch (_) {
      if (!mounted || version != _loadVersion) return;
      setState(() {
        _loading = false;
        _failed = true;
      });
    }
  }

  void _onPlayback() {
    final value = _player?.value;
    if (value == null || _handledCompletion) return;
    if (value.hasError) {
      _handledCompletion = true;
      setState(() => _failed = true);
    } else if (value.isCompleted) {
      _handledCompletion = true;
      if (_index + 1 < widget.steps.length) {
        unawaited(_openStep(_index + 1));
      }
    }
  }

  Future<void> _togglePlayback(VideoPlayerController player) async {
    if (player.value.isPlaying) {
      await player.pause();
    } else if (player.value.isCompleted) {
      await _openStep(_index);
    } else {
      await player.play();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _loadVersion++;
    final player = _player;
    player?.removeListener(_onPlayback);
    if (player != null) unawaited(player.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final step = widget.steps[_index];
    final player = _player;
    final theme = Theme.of(context);
    final last = _index == widget.steps.length - 1;
    final currentUrl = VideoPlayerArgs.httpsUrl(step.videoUrl);
    final shownUrls = <String>{if (currentUrl != null) currentUrl};
    final related = <int>[];
    for (final (index, candidate) in widget.steps.indexed) {
      final url = VideoPlayerArgs.httpsUrl(candidate.videoUrl);
      if (index != _index && url != null && shownUrls.add(url)) {
        related.add(index);
      }
    }

    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text('Exercise ${_index + 1} of ${widget.steps.length}'),
            const SizedBox(height: 8),
            Text(step.name, style: theme.textTheme.headlineSmall),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 4,
              children: [
                for (final detail in [step.sets, step.reps, step.rest])
                  if (detail.isNotEmpty) Chip(label: Text(detail)),
              ],
            ),
            const SizedBox(height: 16),
            if (_loading)
              const LinearProgressIndicator()
            else if (_failed)
              Column(
                children: [
                  const Text('This demo could not play.'),
                  TextButton(
                    onPressed: () => _openStep(_index),
                    child: const Text('Retry demo'),
                  ),
                ],
              )
            else if (player == null)
              const Text('No demo is available for this exercise. Continue when ready.')
            else ...[
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 380),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: AspectRatio(
                      aspectRatio: player.value.aspectRatio,
                      child: VideoPlayer(player),
                    ),
                  ),
                ),
              ),
              ValueListenableBuilder<VideoPlayerValue>(
                valueListenable: player,
                builder: (_, value, _) => Center(
                  child: IconButton(
                    tooltip: value.isPlaying ? 'Pause' : 'Play',
                    icon: Icon(value.isPlaying ? Icons.pause : Icons.play_arrow),
                    onPressed: () => _togglePlayback(player),
                  ),
                ),
              ),
            ],
            const SizedBox(height: 16),
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              spacing: 8,
              children: [
                TextButton(
                  onPressed: _index == 0 ? null : () => _openStep(_index - 1),
                  child: const Text('Previous exercise'),
                ),
                FilledButton(
                  onPressed: last
                      ? () => Navigator.of(context).pop()
                      : () => _openStep(_index + 1),
                  child: Text(last ? 'Back to workout' : 'Next exercise'),
                ),
              ],
            ),
            if (related.isNotEmpty) ...[
              const SizedBox(height: 24),
              const Divider(),
              const SizedBox(height: 8),
              Text('Related videos', style: theme.textTheme.titleMedium),
              const SizedBox(height: 8),
              for (final index in related)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.play_circle_outline),
                  title: Text(widget.steps[index].name),
                  subtitle: Text('Exercise ${index + 1}'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _openStep(index),
                ),
            ],
          ],
        ),
      ),
    );
  }
}
