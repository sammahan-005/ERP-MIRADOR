import Alpine from 'alpinejs'

Alpine.data('alert', function () {
  return {
    isVisible: false,
    dismiss() {
      this.isVisible = false
    },
    init() {
      setTimeout(() => {
        this.isVisible = true
      }, 80)
      setTimeout(() => {
        this.dismiss()
      }, 5000)
    },
  }
})

Alpine.data('themeToggle', function () {
  return {
    theme: 'light',
    init() {
      this.theme = this.$el.dataset.initialTheme || 'light'
    },
    toggle() {
      const next = this.theme === 'dark' ? 'light' : 'dark'
      this.theme = next
      document.documentElement.setAttribute('data-theme', next)
      document.cookie = `app_theme=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    },
  }
})

Alpine.data('globalSearch', function () {
  return {
    open: false,
    q: '',
    results: [],
    loading: false,
    openModal() {
      this.open = true
      this.$nextTick(() => this.$refs.searchInput?.focus())
    },
    closeModal() {
      this.open = false
    },
    async fetchResults() {
      const term = this.q.trim()
      if (term.length < 2) {
        this.results = []
        return
      }
      this.loading = true
      try {
        const res = await fetch(`/search?q=${encodeURIComponent(term)}`)
        if (res.ok) {
          const data = await res.json()
          this.results = data.results || []
        }
      } finally {
        this.loading = false
      }
    },
  }
})

Alpine.data('onboardingTour', function () {
  return {
    active: false,
    stepIndex: 0,
    steps: [],
    rect: { top: 0, left: 0, width: 0, height: 0 },
    popoverStyle: '',
    userId: '',
    forceShow: false,

    init() {
      this.userId = this.$el.dataset.userId || 'guest'
      this.forceShow = this.$el.dataset.forceShow === '1'
      const storageKey = `mirador_tour_done_${this.userId}`

      const catalog = [
        {
          selector: '[data-tour="dashboard"]',
          title: 'Tableau de bord',
          description:
            'Retrouvez ici vos indicateurs clés en temps réel : chiffre d’affaires, impayés, alertes de stock et pointage du jour.',
        },
        {
          selector: '[data-tour="sales"]',
          title: 'Ventes & CRM',
          description:
            'Gérez votre pipeline commercial, vos clients, vos devis, commandes, bons de livraison, factures et avoirs.',
        },
        {
          selector: '[data-tour="inventory"]',
          title: 'Inventaire & Stocks',
          description:
            'Suivez votre catalogue produits/services, les mouvements de stock, les réservations et les inventaires physiques.',
        },
        {
          selector: '[data-tour="purchases"]',
          title: 'Achats & Fournisseurs',
          description:
            'Passez vos commandes fournisseurs, réceptionnez la marchandise en stock et suivez vos règlements.',
        },
        {
          selector: '[data-tour="hr"]',
          title: 'Ressources humaines',
          description:
            'Centralisez l’annuaire des employés, les demandes de congés (jours ouvrés), le pointage et les bulletins de paie PDF.',
        },
        {
          selector: '[data-tour="finance"]',
          title: 'Finance & Trésorerie',
          description:
            'Consultez la balance âgée des créances clients et l’évolution mensuelle de votre trésorerie.',
        },
        {
          selector: '[data-tour="search"]',
          title: 'Recherche rapide (Ctrl+K)',
          description:
            'Retrouvez instantanément un client, un produit, une facture ou un employé depuis n’importe quelle page.',
        },
        {
          selector: '[data-tour="user-menu"]',
          title: 'Mon compte & Visite guidée',
          description:
            'Modifiez votre profil, votre mot de passe ou relancez cette visite guidée à tout moment.',
        },
      ]

      this.steps = catalog.filter((s) => {
        const el = document.querySelector(s.selector)
        if (!el) return false
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0
      })

      if (this.steps.length === 0) return

      if (this.forceShow || !localStorage.getItem(storageKey)) {
        setTimeout(() => this.start(), 250)
      }

      window.addEventListener('resize', () => {
        if (this.active) this.updatePosition()
      })
    },

    start() {
      if (this.steps.length === 0) return
      this.stepIndex = 0
      this.active = true
      this.$nextTick(() => this.updatePosition())
    },

    updatePosition() {
      const current = this.steps[this.stepIndex]
      if (!current) return
      const el = document.querySelector(current.selector)
      if (!el) return
      const r = el.getBoundingClientRect()
      const pad = 6
      this.rect = {
        top: Math.max(4, r.top - pad),
        left: Math.max(4, r.left - pad),
        width: r.width + pad * 2,
        height: r.height + pad * 2,
      }
      const popWidth = 330
      const left = Math.min(
        Math.max(12, r.left),
        Math.max(12, window.innerWidth - popWidth - 16)
      )
      const top = Math.min(r.bottom + 14, window.innerHeight - 210)
      this.popoverStyle = `top: ${top}px; left: ${left}px; width: ${popWidth}px;`
    },

    next() {
      if (this.stepIndex < this.steps.length - 1) {
        this.stepIndex += 1
        this.$nextTick(() => this.updatePosition())
      } else {
        this.finish()
      }
    },

    prev() {
      if (this.stepIndex > 0) {
        this.stepIndex -= 1
        this.$nextTick(() => this.updatePosition())
      }
    },

    finish() {
      this.active = false
      localStorage.setItem(`mirador_tour_done_${this.userId}`, '1')
    },
  }
})

Alpine.start()
