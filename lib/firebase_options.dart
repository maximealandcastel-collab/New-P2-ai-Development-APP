import 'package:firebase_core/firebase_core.dart';

/// Native configuration remains the default. Supply per-target values together
/// for builds where the platform configuration file is unavailable.
FirebaseOptions? firebaseOptions({
  String apiKey = const String.fromEnvironment('FIREBASE_API_KEY'),
  String appId = const String.fromEnvironment('FIREBASE_APP_ID'),
  String sender = const String.fromEnvironment('FIREBASE_MESSAGING_SENDER_ID'),
  String project = const String.fromEnvironment('FIREBASE_PROJECT_ID'),
}) {
  final fields = [apiKey, appId, sender, project].map((s) => s.trim());
  if (fields.every((s) => s.isEmpty)) return null;
  if (fields.any((s) => s.isEmpty)) {
    throw StateError('Incomplete Firebase build configuration');
  }
  return FirebaseOptions(
    apiKey: apiKey.trim(),
    appId: appId.trim(),
    messagingSenderId: sender.trim(),
    projectId: project.trim(),
  );
}

Future<void>? _starting;

Future<void> ensureFirebase() => _starting ??= Future.microtask(_initialize);

Future<void> _initialize() async {
  try {
    await Firebase.initializeApp(options: firebaseOptions());
  } catch (_) {
    _starting = null;
    rethrow;
  }
}
