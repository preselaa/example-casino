// Refuses to run inside another website's frame, so nobody can trick people into clicking buttons here.
if (top !== self) { document.documentElement.style.display = 'none'; try { top.location = self.location; } catch { } throw new Error('Framed'); }
