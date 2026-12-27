(function () {
  // Sync theme with website/index.html
  var root = document.documentElement;
  var themeToggle = document.getElementById('docsThemeToggle');
  var moon = document.getElementById('docsIconMoon');
  var sun = document.getElementById('docsIconSun');

  function applyTheme(dark) {
    if (dark) {
      root.classList.add('dark');
      if (moon) moon.setAttribute('hidden', '');
      if (sun) sun.removeAttribute('hidden');
      if (themeToggle) themeToggle.setAttribute('aria-label', 'Switch to light theme');
    } else {
      root.classList.remove('dark');
      if (sun) sun.setAttribute('hidden', '');
      if (moon) moon.removeAttribute('hidden');
      if (themeToggle) themeToggle.setAttribute('aria-label', 'Switch to dark theme');
    }
  }

  applyTheme(root.classList.contains('dark'));
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = !root.classList.contains('dark');
      applyTheme(next);
      try {
        localStorage.setItem('learntest_site_theme', next ? 'dark' : 'light');
      } catch (e) {}
    });
  }

  // Mobile sidebar drawer
  var menuBtn = document.getElementById('docsMenuBtn');
  var sidebar = document.getElementById('docsSidebar');
  var backdrop = document.getElementById('docsBackdrop');

  function setDrawer(open) {
    if (!sidebar || !backdrop || !menuBtn) return;
    sidebar.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      setDrawer(!sidebar.classList.contains('open'));
    });
  }
  if (backdrop) {
    backdrop.addEventListener('click', function () {
      setDrawer(false);
    });
  }

  // Close drawer on sidebar link click (mobile)
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('#docsSidebar a[href^="#"]'));
  navLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      setDrawer(false);
    });
  });

  // Live instant docs search filtering sidebar items & sections
  var searchInput = document.getElementById('docsSearch');
  var noResults = document.getElementById('docsNoResults');
  var groups = Array.prototype.slice.call(document.querySelectorAll('.docs-nav-group'));

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      var q = searchInput.value.trim().toLowerCase();
      var totalShown = 0;

      groups.forEach(function (group) {
        var links = Array.prototype.slice.call(group.querySelectorAll('a[href^="#"]'));
        var groupShown = 0;
        links.forEach(function (link) {
          var targetId = link.getAttribute('href').slice(1);
          var section = document.getElementById(targetId);
          var haystack = (link.textContent + ' ' + (section ? section.textContent : '')).toLowerCase();
          var match = !q || haystack.indexOf(q) !== -1;
          link.parentElement.style.display = match ? '' : 'none';
          if (match) {
            groupShown++;
            totalShown++;
          }
        });
        group.style.display = groupShown > 0 ? '' : 'none';
      });

      if (noResults) {
        noResults.style.display = totalShown === 0 ? 'block' : 'none';
      }
    });
  }

  // Copy buttons for code blocks
  var copyButtons = Array.prototype.slice.call(document.querySelectorAll('.docs-code .copy-btn'));
  copyButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = document.getElementById(btn.getAttribute('data-copy'));
      if (!target) return;
      var text = target.textContent || '';
      var done = function () {
        var prev = btn.textContent;
        btn.textContent = 'Copied';
        setTimeout(function () {
          btn.textContent = prev;
        }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(done);
      } else {
        done();
      }
    });
  });

  // Scroll spy for sidebar + right TOC
  var sections = Array.prototype.slice.call(document.querySelectorAll('.docs-section[id]'));
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('#docsToc a[href^="#"]'));

  function setActive(id) {
    navLinks.forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('href') === '#' + id);
    });
    tocLinks.forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('href') === '#' + id);
    });
  }

  if ('IntersectionObserver' in window && sections.length > 0) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        });
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: 0 }
    );
    sections.forEach(function (sec) {
      observer.observe(sec);
    });
  }
})();
