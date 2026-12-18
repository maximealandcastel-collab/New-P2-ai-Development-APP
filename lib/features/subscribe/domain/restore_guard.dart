/// Store events can arrive before restorePurchases() returns. Once that
/// happens the purchase listener owns the UI, including verification errors.
class RestoreGuard {
  bool _running = false;
  bool _receivedEvent = false;

  void onStoreEvent() => _receivedEvent = true;

  Future<void> run({
    required Future<void> Function() restore,
    required void Function() onEmpty,
    required void Function() onFailure,
  }) async {
    if (_running) return;
    _running = true;
    _receivedEvent = false;
    try {
      await restore();
    } catch (_) {
      if (!_receivedEvent) onFailure();
      return;
    } finally {
      _running = false;
    }
    if (!_receivedEvent) onEmpty();
  }
}
