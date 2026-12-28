import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/trainer_library_screen.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/shared_workout_player.dart';
import 'package:pler_to_pler_app/features/contents/core/workout_tutorial.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/features/contents/presentation/arguments/video_player_args.dart';
import 'package:video_player/video_player.dart';

class ExerciseVideoButton extends StatelessWidget {
  const ExerciseVideoButton({super.key, required this.name, this.videoUrl});

  final String name;
  final String? videoUrl;

  @override
  Widget build(BuildContext context) {
    final related = WorkoutTutorial.relatedTo(name);
    final url = videoUrl ?? related?.url;
    if (url == null) return const SizedBox.shrink();
    final title = videoUrl == null ? related!.title : name;
    return TextButton.icon(
      icon: const Icon(Icons.play_circle_outline),
      label: Text(videoUrl == null ? 'Related video · $title' : 'Watch exercise demo'),
      onPressed: () => VideoPlayerArgs.open(videoUrl: url, title: title),
    );
  }
}

class WorkoutVideoStep {
  const WorkoutVideoStep({
    required this.name,
    required this.sets,
    required this.reps,
    required this.rest,
    this.muscleGroup = '',
    this.videoUrl,
  });

  final String name;
  final String sets;
  final String reps;
  final String rest;
  final String muscleGroup;
  final String? videoUrl;
}

/// Plays the stored exercise demos in the generated session's order.
class WorkoutVideoGuideScreen extends StatefulWidget {
  const WorkoutVideoGuideScreen({
    super.key,
    required this.title,
    required this.steps,
    this.trainerId,
  }) : assert(steps.length > 0);

  final String title;
  final String? trainerId;
  final List<WorkoutVideoStep> steps;

  static Future<void> open(
    BuildContext context, {
    required String title,
    required List<WorkoutVideoStep> steps,
    String? trainerId,
  }) async {
    if (steps.isEmpty) {
      return;
    }
    await Navigator.of(context).push<void>(MaterialPageRoute(
      builder: (_) => WorkoutVideoGuideScreen(title: title, steps: steps, trainerId: trainerId),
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
    final first = widget.steps.indexWhere(
      (step) => WorkoutTutorial.playable(step.videoUrl) != null,
    );
    unawaited(_openStep(first < 0 ? 0 : first));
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
    final url = WorkoutTutorial.playable(widget.steps[index].videoUrl);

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

    final player = WorkoutTutorial.player(url);
    _player = player;
    try {
      await player.initialize().timeout(const Duration(seconds: 20));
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
      final next = widget.steps.indexWhere(
        (s) => WorkoutTutorial.playable(s.videoUrl) != null, _index + 1,
      );
      if (next >= 0) unawaited(_openStep(next));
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
    final hasGuide = widget.steps.any((s) => WorkoutTutorial.playable(s.videoUrl) != null);
    final step = widget.steps[_index];
    final player = _player;
    final theme = Theme.of(context);
    final last = _index == widget.steps.length - 1;
    final currentUrl = WorkoutTutorial.playable(step.videoUrl);
    final shownUrls = <String>{if (currentUrl != null) currentUrl};
    final related = <int>[];
    for (final (index, candidate) in widget.steps.indexed) {
      final url = WorkoutTutorial.playable(candidate.videoUrl);
      if (index != _index && url != null && shownUrls.add(url)) {
        related.add(index);
      }
    }

    final extras = widget.steps
        .map((item) => WorkoutTutorial.relatedTo(item.name))
        .whereType<WorkoutTutorial>()
        .where((clip) => shownUrls.add(clip.url))
        .toList();

    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (widget.trainerId != null && widget.trainerId!.isNotEmpty) ...[
              TrainerLibraryActions(trainerId: widget.trainerId!, trainerName: 'Your coach', showGenerate: false),
              const SizedBox(height: 12),
            ],
            if (!hasGuide) ...[
              Text('Exercise instructions', style: theme.textTheme.titleLarge),
              const SizedBox(height: 8),
              Text(widget.steps.map((s) => s.name).join(' · ')),
            ],
            if (hasGuide) ...[
              Text('Exercise demo · ${_index + 1} of ${widget.steps.length}'),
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
            ],
            const SizedBox(height: 20),
            // Sample previews do not request paid trainer media.
            if (widget.trainerId != null && widget.trainerId!.isNotEmpty)
              _SessionVideos(widget.steps, widget.trainerId, () async {
                await _player?.pause();
              }),
            if (related.isNotEmpty || extras.isNotEmpty) ...[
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
              for (final clip in extras)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.play_circle_outline),
                  title: Text(clip.title),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () async {
                    await _player?.pause();
                    if (mounted) VideoPlayerArgs.open(videoUrl: clip.url, title: clip.title);
                  },
                ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Fetch once per opened guide. A trainer's signed media is requested only
/// after the user chooses a video, and is never written into the plan.
class _SessionVideos extends StatefulWidget {
  const _SessionVideos(this.steps, this.trainerId, this.pause);
  final List<WorkoutVideoStep> steps;
  final String? trainerId;
  final Future<void> Function() pause;

  @override
  State<_SessionVideos> createState() => _SessionVideosState();
}

class _SessionVideosState extends State<_SessionVideos> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  final service = MarketplaceService.instance;
  late Future<WorkoutVideoMatches> matches = _load();
  String? opening;
  String? error;

  Future<WorkoutVideoMatches> _load() => service.workoutVideos(
    trainerId: widget.trainerId,
    exercises: [
      for (final step in widget.steps)
        (name: step.name, muscleGroup: step.muscleGroup),
    ],
  );

  Future<void> _open(String trainer, WorkoutVideoMatch item) async {
    if (opening != null) return;
    setState(() { opening = item.id; error = null; });
    try {
      await widget.pause();
      if (item.full) {
        Future<List<WorkoutSegment>> reload() => service.sharedPlayback(trainer, item.id);
        final segments = await reload();
        if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
        await Navigator.of(context).push<void>(MaterialPageRoute(
          builder: (_) => SharedWorkoutPlayer(
            title: item.title, segments: segments, reload: reload,
          ),
        ));
      } else {
        final url = await service.trainerPlayback(trainer, item.id);
        if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
        await VideoPlayerArgs.open<void>(videoUrl: url, title: item.title);
      }
    } catch (_) {
      if (mounted) setState(() => error = 'Couldn’t open this video. Tap it to try again.');
    } finally {
      if (mounted) setState(() => opening = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return FutureBuilder<WorkoutVideoMatches>(
      future: matches,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const LinearProgressIndicator();
        }
        if (snapshot.hasError) {
          final failure = snapshot.error;
          final locked = failure is MarketplaceException &&
              [401, 403].contains(failure.statusCode);
          return Column(children: [
            Text(locked ? 'Trainer videos require an active booking or subscription.'
                : 'Trainer videos are temporarily unavailable.'),
            TextButton(onPressed: () => setState(() => matches = _load()),
              child: const Text('Retry videos')),
          ]);
        }
        final result = snapshot.requireData;
        if (result.items.isEmpty) {
          return const Text('No matching trainer videos for this session yet.');
        }
        return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (error != null) Text(error!),
          for (final full in [false, true])
            if (result.items.any((item) => item.full == full)) ...[
              Text(full ? 'Related full workouts' : 'Exercise demos',
                style: Theme.of(context).textTheme.titleMedium),
              for (final item in result.items.where((item) => item.full == full))
                Container(
                  margin: const EdgeInsets.symmetric(vertical: 6),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(colors: [Colors.white, Color(0xffffecdc)]),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0x26000000)),
                    boxShadow: const [BoxShadow(color: Color(0x10000000),
                      blurRadius: 10, offset: Offset(0, 3))],
                  ),
                  child: ListTile(
                    textColor: const Color(0xff212127),
                    leading: opening == item.id
                        ? const SizedBox.square(dimension: 22, child: CircularProgressIndicator())
                        : const Icon(Icons.play_circle_outline, color: Color(0xffcc5800)),
                    title: Text(item.title),
                    subtitle: Text(item.exercise ?? item.reason),
                    onTap: opening == null ? () => _open(result.trainerId, item) : null,
                  ),
                ),
            ],
        ]);
      },
    );
  }
}
