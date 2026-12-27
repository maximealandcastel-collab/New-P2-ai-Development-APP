import 'package:pler_to_pler_app/features/contents/presentation/arguments/video_player_args.dart';
import 'package:video_player/video_player.dart';

enum WorkoutTutorial {
  hipThrust('Hip thrust form', 'hip-thrust.mp4', {
    'hip thrust', 'hip thrusts', 'barbell hip thrust', 'barbell hip thrusts',
    'bodyweight hip thrust', 'bodyweight hip thrusts',
  }),
  advancedAbs('Advanced abs', 'advanced-abs.mp4', {
    'advanced abs', 'advanced abs workout',
  }),
  deadlift('Barbell deadlift form', 'barbell-deadlift.mp4', {
    'barbell deadlift', 'barbell deadlifts', 'conventional deadlift',
    'conventional deadlifts', 'conventional barbell deadlift',
    'barbell conventional deadlift',
  });

  const WorkoutTutorial(this.title, this.filename, this.names);
  final String title;
  final String filename;
  final Set<String> names;

  String get asset => 'assets/tutorials/$filename';
  String get url => 'asset://$asset';

  static String _normalize(String name) =>
      name.trim().toLowerCase().replaceAll(RegExp(r'[\s_-]+'), ' ');

  static String? forExercise(String? name, Object? suggestedVideo) {
    final remote = VideoPlayerArgs.httpsUrl(suggestedVideo);
    if (remote != null) return remote;
    final key = _normalize(name ?? '');
    for (final tutorial in values) {
      if (tutorial.names.contains(key)) return tutorial.url;
    }
    return null;
  }

  static WorkoutTutorial? fromUrl(String? url) {
    for (final tutorial in values) {
      if (tutorial.url == url) return tutorial;
    }
    return null;
  }

  static String? playable(String? url) =>
      fromUrl(url)?.url ?? VideoPlayerArgs.httpsUrl(url);

  static VideoPlayerController player(String url) {
    final clip = fromUrl(url);
    if (clip != null) return VideoPlayerController.asset(clip.asset);
    final uri = Uri.tryParse(url);
    if (uri == null || !{'https', 'http'}.contains(uri.scheme) ||
        uri.host.isEmpty || uri.userInfo.isNotEmpty) {
      throw const FormatException('Unsupported video URL');
    }
    return VideoPlayerController.networkUrl(uri);
  }

  static WorkoutTutorial? relatedTo(String name) {
    final key = _normalize(name);
    if (const {'v up', 'v ups', 'tuck up', 'tuck ups', 'hollow hold',
        'hollow body hold', 'reverse crunch', 'reverse crunches'}.contains(key)) {
      return advancedAbs;
    }
    return null;
  }
}
