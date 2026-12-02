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

const TOUR_STEPS_BY_ROLE = {
  admin: [
    {
      selector: '[data-tour="dashboard"]',
      title: 'Vue globale de l’entreprise',
      description:
        'Pilotez l’ensemble de l’ERP depuis ce tableau de bord : chiffre d’affaires, impayés, alertes de stock et présences du jour.',
    },
    {
      selector: '[data-tour="sales"]',
      title: 'Ventes & Pipeline CRM',
      description:
        'Supervisez les opportunités commerciales, les clients, les devis, commandes, bons de livraison, factures et avoirs.',
    },
    {
      selector: '[data-tour="inventory"]',
      title: 'Inventaire & Stocks',
      description:
        'Contrôlez le catalogue produits/services, les mouvements de stock, les réservations et les inventaires physiques.',
    },
    {
      selector: '[data-tour="purchases"]',
      title: 'Achats & Fournisseurs',
      description:
        'Validez les commandes fournisseurs, suivez les réceptions en stock et les règlements associés.',
    },
    {
      selector: '[data-tour="hr"]',
      title: 'RH, Rôles & Paie',
      description:
        'Gérez les comptes employés et leurs rôles RBAC, validez les congés, suivez les présences et générez les bulletins de paie.',
    },
    {
      selector: '[data-tour="finance"]',
      title: 'Finance & Trésorerie',
      description:
        'Analysez la balance âgée des créances clients et l’évolution mensuelle de la trésorerie.',
    },
    {
      selector: '[data-tour="settings"]',
      title: 'Configuration & Journal d’audit',
      description:
        'Paramétrez votre entreprise (devise, TVA, mentions légales) et consultez le journal d’audit des actions sensibles.',
    },
  ],
  manager: [
    {
      selector: '[data-tour="dashboard"]',
      title: 'Tableau de bord Direction',
      description:
        'Suivez vos indicateurs clés en temps réel : chiffre d’affaires, créances en attente, alertes de stock et présences.',
    },
    {
      selector: '[data-tour="sales"]',
      title: 'Pilotage commercial',
      description:
        'Consultez le pipeline de l’équipe, les clients, les devis, commandes, livraisons et factures.',
    },
    {
      selector: '[data-tour="inventory"]',
      title: 'Stocks & Valorisation',
      description:
        'Surveillez les niveaux de stock, les mouvements et validez les inventaires physiques.',
    },
    {
      selector: '[data-tour="purchases"]',
      title: 'Achats & Approvisionnements',
      description:
        'Suivez les commandes fournisseurs, réceptions de marchandises et factures d’achat.',
    },
    {
      selector: '[data-tour="hr"]',
      title: 'Équipe, Congés & Paie',
      description:
        'Gérez l’annuaire des collaborateurs, approuvez les demandes de congés et supervisez la paie.',
    },
    {
      selector: '[data-tour="finance"]',
      title: 'Finance & Trésorerie',
      description:
        'Consultez la balance âgée des clients et le suivi mensuel de la trésorerie.',
    },
    {
      selector: '[data-tour="settings"]',
      title: 'Paramètres de l’entreprise',
      description:
        'Mettez à jour les informations légales, la TVA par défaut et les séquences de numérotation.',
    },
  ],
  sales: [
    {
      selector: '[data-tour="dashboard"]',
      title: 'Tableau de bord commercial',
      description:
        'Visualisez rapidement vos ventes, factures en cours et indicateurs du jour.',
    },
    {
      selector: '[data-tour="sales"]',
      title: 'Votre espace Ventes & CRM',
      description:
        'Accédez à votre espace commercial, animez votre pipeline d’opportunités, créez vos devis, commandes, livraisons et factures clients.',
    },
    {
      selector: '[data-tour="hr"]',
      title: 'Mes congés, présences & paie',
      description:
        'Posez vos demandes de congés, enregistrez votre pointage quotidien et consultez vos bulletins de paie.',
    },
  ],
  warehouse: [
    {
      selector: '[data-tour="dashboard"]',
      title: 'Tableau de bord Logistique',
      description:
        'Repérez d’un coup d’œil les alertes de rupture de stock et l’activité du jour.',
    },
    {
      selector: '[data-tour="inventory"]',
      title: 'Inventaire & Mouvements de stock',
      description:
        'Gérez les articles, enregistrez les entrées/sorties manuelles, suivez les réservations et réalisez les inventaires physiques.',
    },
    {
      selector: '[data-tour="purchases"]',
      title: 'Achats & Réceptions fournisseurs',
      description:
        'Suivez les commandes fournisseurs attendues et réceptionnez la marchandise directement en stock.',
    },
    {
      selector: '[data-tour="hr"]',
      title: 'Mes congés, présences & paie',
      description:
        'Enregistrez votre pointage journalier, soumettez vos congés et consultez vos bulletins de paie.',
    },
  ],
  accountant: [
    {
      selector: '[data-tour="dashboard"]',
      title: 'Tableau de bord financier',
      description:
        'Suivez le chiffre d’affaires, les encaissements et les créances clients en temps réel.',
    },
    {
      selector: '[data-tour="sales"]',
      title: 'Facturation & Clients',
      description:
        'Consultez les factures, émettez des avoirs et enregistrez les règlements clients.',
    },
    {
      selector: '[data-tour="purchases"]',
      title: 'Factures & Règlements fournisseurs',
      description:
        'Contrôlez les factures fournisseurs et suivez les paiements effectués.',
    },
    {
      selector: '[data-tour="finance"]',
      title: 'Balance âgée & Trésorerie',
      description:
        'Analysez l’ancienneté des créances clients et l’évolution mensuelle de votre trésorerie.',
    },
    {
      selector: '[data-tour="hr"]',
      title: 'Paie & Avances',
      description:
        'Préparez les fiches de paie mensuelles, gérez les avances et exportez les bulletins PDF.',
    },
    {
      selector: '[data-tour="settings"]',
      title: 'Paramètres comptables',
      description:
        'Configurez la devise, la TVA par défaut et les mentions légales des documents.',
    },
  ],
  staff: [
    {
      selector: '[data-tour="dashboard"]',
      title: 'Votre espace personnel',
      description:
        'Retrouvez ici votre pointage du jour et les informations utiles de votre compte.',
    },
    {
      selector: '[data-tour="hr"]',
      title: 'Mes congés, présences & paie',
      description:
        'Pointez votre présence quotidienne, déposez vos demandes de congés et téléchargez vos bulletins de paie.',
    },
  ],
}

const TOUR_COMMON_TAIL_STEPS = [
  {
    selector: '[data-tour="search"]',
    title: 'Recherche rapide (Ctrl+K)',
    description:
      'Retrouvez instantanément un élément accessible selon vos droits depuis n’importe quelle page.',
  },
  {
    selector: '[data-tour="user-menu"]',
    title: 'Mon compte & Visite guidée',
    description:
      'Mettez à jour votre profil, votre mot de passe ou relancez cette visite guidée à tout moment.',
  },
]

Alpine.data('onboardingTour', function () {
  return {
    active: false,
    stepIndex: 0,
    steps: [],
    rect: { top: 0, left: 0, width: 0, height: 0 },
    popoverStyle: '',
    userId: '',
    userRole: 'staff',
    roleLabel: '',
    forceShow: false,

    init() {
      this.userId = this.$el.dataset.userId || 'guest'
      this.userRole = this.$el.dataset.userRole || 'staff'
      this.roleLabel = this.$el.dataset.userRoleLabel || ''
      this.forceShow = this.$el.dataset.forceShow === '1'
      const storageKey = `mirador_tour_done_${this.userId}_${this.userRole}`

      const roleSteps = TOUR_STEPS_BY_ROLE[this.userRole] || TOUR_STEPS_BY_ROLE.staff
      const catalog = [...roleSteps, ...TOUR_COMMON_TAIL_STEPS]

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
      localStorage.setItem(`mirador_tour_done_${this.userId}_${this.userRole}`, '1')
    },
  }
})

Alpine.start()
