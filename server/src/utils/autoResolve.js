const Swap = require('../models/Swap');
const { recalculateUserStats } = require('./trust');

async function resolveStaleCompletions(now = new Date()) {
  const staleSwaps = await Swap.find({
    status: 'scheduled',
    'completion.confirmations.0': { $exists: true },
    'completion.confirmations.1': { $exists: false },
    'completion.autoResolveAt': { $lte: now },
  });

  for (const swap of staleSwaps) {
    swap.status = 'completed';
    swap.completedAt = now;
    swap.completion.secondConfirmedAt = now;
    swap.completion.autoResolved = true;
    swap.completion.autoResolveAt = null;
    swap.flaggedForAdmin = true;
    swap.flagReason = 'auto_resolved_completion';
    await swap.save();
    await Promise.all([recalculateUserStats(swap.requester), recalculateUserStats(swap.recipient)]);
  }

  return staleSwaps.length;
}

function startAutoResolveJob(intervalMs = 15 * 60 * 1000) {
  const run = () => {
    resolveStaleCompletions().catch((error) => {
      console.error('Auto-resolve job failed', error);
    });
  };

  run();
  const timer = setInterval(run, intervalMs);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  return () => clearInterval(timer);
}

module.exports = { resolveStaleCompletions, startAutoResolveJob };
