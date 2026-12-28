import 'shared_workout_player.dart';
import 'package:pler_to_pler_app/widgets/coach_portrait.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/features/contents/presentation/arguments/video_player_args.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/user/workout_find/presentation/workout_find_screen.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';

class TrainerLibraryActions extends StatelessWidget {
  const TrainerLibraryActions({
    super.key,
    required this.trainerId,
    required this.trainerName,
    this.service,
    this.showGenerate = true,
    this.onGenerate,
  });

  final String trainerId;
  final String trainerName;
  final MarketplaceService? service;
  final bool showGenerate;
  final VoidCallback? onGenerate;

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(18),
      clipBehavior: Clip.antiAlias,
      child: Column(children: [
        ListTile(
          leading: Icon(Icons.play_circle_outline, color: accent),
          title: const Text('Full workout videos'),
          subtitle: const Text('Complete guided workout sessions'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
            builder: (_) => Scaffold(
              appBar: AppBar(title: const Text('Full workout videos')),
              body: _TrainerLibrary(
                full: true, trainerId: trainerId, trainerName: trainerName,
                service: service ?? MarketplaceService.instance,
              ),
            ),
          )),
        ),
        const Divider(height: 1),
        ListTile(
          leading: Icon(Icons.ondemand_video_outlined, color: accent),
          title: const Text('Exercise demos & tutorials'),
          subtitle: const Text('Short clips for technique and exercise form'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
            builder: (_) => Scaffold(
              appBar: AppBar(title: const Text('Exercise demos & tutorials')),
              body: _TrainerLibrary(full: false, trainerId: trainerId,
                trainerName: trainerName, service: service ?? MarketplaceService.instance),
            ),
          )),
        ),
        const Divider(height: 1),
        if (showGenerate) ListTile(
          leading: Icon(Icons.fitness_center, color: accent),
          title: const Text('Generate workout'),
          trailing: const Icon(Icons.chevron_right),
          onTap: onGenerate ?? () => Navigator.of(context).push(MaterialPageRoute<void>(
            builder: (_) => WorkoutFinderFlow(trainerId: trainerId),
          )),
        ),
      ]),
    );
  }
}

class _TrainerLibrary extends StatefulWidget {
  final bool full;
  const _TrainerLibrary({super.key, required this.full,
    required this.trainerId,
    required this.trainerName,
    required this.service,
  });

  final String trainerId;
  final String trainerName;
  final MarketplaceService service;

  @override
  State<_TrainerLibrary> createState() => _TrainerLibraryState();
}

class _TrainerLibraryState extends State<_TrainerLibrary> {
  late final _portraits = loadCoachPhotos(widget.trainerId);
  final _videos = <TrainerVideo>[];
  int? _offset = 0;
  bool _loading = false;
  String? _error;
  String? _opening;
  String? _category;
  bool _publishedMode = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  void _handleError(Object error) {
    if (!mounted) return;
    final status = error is MarketplaceException ? error.statusCode : null;
    setState(() {
      if (status == 401 || status == 403) {
        _videos.clear();
        _offset = 0;
        _error = 'Check your booking or subscription to access these videos.';
      } else if (status == 503) {
        _error = 'The exercise library is temporarily unavailable.';
      } else {
        _error = 'Couldn’t load exercise videos. Please try again.';
      }
    });
  }

  Future<void> _load({bool refresh = false}) async {
    if (_loading || _opening != null) return;
    final offset = refresh ? 0 : _offset;
    if (offset == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      if (refresh) _publishedMode = false;
      TrainerVideoPage page;
      if (_publishedMode) {
        page = await widget.service.publishedVideoPage(widget.trainerId, full: widget.full, offset: offset);
      } else {
        try {
          page = widget.full
              ? await widget.service.sharedWorkouts(widget.trainerId, offset: offset)
              : await widget.service.trainerVideos(widget.trainerId, offset: offset);
          if (offset == 0 && page.items.isEmpty && page.nextOffset == null) {
            page = await widget.service.publishedVideoPage(widget.trainerId, full: widget.full);
            _publishedMode = true;
          }
        } on MarketplaceException catch (error) {
          // The published feed is a separate authorized catalog, not a way
          // around an explicit subscription or authentication denial.
          if (error.statusCode != 404 || offset != 0) rethrow;
          page = await widget.service.publishedVideoPage(widget.trainerId, full: widget.full);
          _publishedMode = true;
        }
      }
      if (!mounted) return;
      setState(() {
        if (offset == 0) { _videos.clear(); _category = null; }
        final seen = _videos.map((video) => video.id).toSet();
        _videos.addAll(page.items.where((item) =>
            (!widget.full || item.durationSeconds == null || item.durationSeconds! >= 900) && seen.add(item.id)));
        _offset = page.nextOffset;
      });
    } catch (error) {
      if (refresh && mounted) _offset = 0;
      _handleError(error);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _play(TrainerVideo video) async {
    if (_opening != null || _loading) return;
    setState(() => _opening = video.id);
    try {
      if (video.directUrl != null) {
        if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
        final segments = [WorkoutSegment(video.title, Uri.parse(video.directUrl!), 0, false, const [])];
        await Navigator.of(context).push(MaterialPageRoute<void>(
          builder: (_) => SharedWorkoutPlayer(
            title: video.title, segments: segments,
            minimumVideoSeconds: widget.full ? 900 : 0,
            fallbackVideoUrl: video.fallbackUrl == null ? null : Uri.parse(video.fallbackUrl!),
            reload: () async {
              final fresh = await widget.service.publishedVideoPage(widget.trainerId, full: widget.full,
                offset: 0);
              for (final item in fresh.items) {
                if (item.id == video.id && item.directUrl != null) {
                  return [WorkoutSegment(item.title, Uri.parse(item.directUrl!), 0, false, const [])];
                }
              }
              return segments;
            },
          ),
        ));
        return;
      }
      if (widget.full) {
        final segments = await widget.service.sharedPlayback(widget.trainerId, video.id);
        if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
        final knownDuration = segments.fold<int>(0, (sum, item) => sum + item.seconds);
        if (segments.every((item) => item.seconds > 0) && knownDuration < 900) {
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('This is a short clip, not a full workout session.')));
          return;
        }
        await Navigator.of(context).push(MaterialPageRoute<void>(
          builder: (_) => SharedWorkoutPlayer(
            title: video.title, segments: segments,
            reload: () => widget.service.sharedPlayback(widget.trainerId, video.id),
          )));
        return;
      }
      final url = await widget.service.trainerPlayback(widget.trainerId, video.id);
      if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
      await VideoPlayerArgs.open<void>(videoUrl: url, title: video.title);
    } catch (error) {
      if (!mounted) return;
      if (error is MarketplaceException && [401, 403].contains(error.statusCode)) {
        _handleError(error);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Couldn’t open this video. Try again.')),
        );
      }
    } finally {
      if (mounted) setState(() => _opening = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    final categories = _videos.map((v) => v.category).whereType<String>().toSet().toList()..sort();
    final visible = _videos.where((v) => _category == null || v.category == _category).toList();
    return PearlBody(
      child: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => _load(refresh: true),
          child: ListView.builder(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            itemCount: visible.length + 2,
            itemBuilder: (context, index) {
              if (index == 0) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                    FutureBuilder<List<String>>(
                      future: _portraits,
                      builder: (_, snapshot) => ClipOval(child: SizedBox.square(
                        dimension: 44,
                        child: CoachPortrait(urls: snapshot.data ?? const [],
                          fallback: const Icon(Icons.person_outline)),
                      )),
                    ),
                    const SizedBox(width: 12),
                    Expanded(child: Text(widget.trainerName, style: Theme.of(context).textTheme.titleLarge)),
                    ]),
                    const SizedBox(height: 12),
                    Text(widget.full ? 'Full guided sessions · 15 minutes and longer' : 'Short technique and exercise demonstrations'),
                    if (categories.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Wrap(spacing: 8, children: [
                      ChoiceChip(label: const Text('All'), selected: _category == null, onSelected: (_) => setState(() => _category = null)),
                      for (final category in categories) ChoiceChip(label: Text(category), selected: _category == category, onSelected: (_) => setState(() => _category = category)),
                    ])),
                  ]),
                );
              }
              if (index > visible.length) {
                if (_loading) return LinearProgressIndicator(color: accent);
                if (_error != null) {
                  return Column(children: [
                    Text(_error!),
                    TextButton(onPressed: () => _load(), child: const Text('Retry')),
                  ]);
                }
                if (_offset != null) {
                  return TextButton(onPressed: () => _load(), child: const Text('Load more'));
                }
                return visible.isEmpty
                    ? Text(widget.full ? 'No full workouts are available yet.' : 'No standalone demos yet. See Full workouts.')
                    : const SizedBox.shrink();
              }
              final video = visible[index - 1];
              return Card(
                color: Colors.white,
                elevation: 0,
                child: ListTile(
                  leading: Icon(Icons.play_circle_outline, color: accent),
                  title: Text(video.title),
                  subtitle: Text([if (video.platformVideo) 'Platform library', if (video.category != null) video.category!, if (video.durationSeconds != null) '${(video.durationSeconds! ~/ 60)}:${(video.durationSeconds! % 60).toString().padLeft(2, '0')}' else if (widget.full) 'Full workout'].join(' · ')),
                  trailing: _opening == video.id
                      ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.chevron_right),
                  onTap: () => _play(video),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
