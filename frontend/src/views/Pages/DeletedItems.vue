<template>
  <v-container fluid class="theia-view">
    <div class="page-header">
      <div>
        <div class="page-heading">Deleted Items</div>
        <div class="page-sub">Items removed from inventory — restore any of them back to active stock</div>
      </div>
      <div class="header-actions">
        <div class="search-wrap">
          <v-icon size="14" color="#9A7858">mdi-magnify</v-icon>
          <input v-model="search" type="text" placeholder="Search deleted items..." class="search-input-proto" />
        </div>
      </div>
    </div>

    <div class="cust-table-card">
      <div class="filter-row">
        <div class="per-pg">
          Branch:
          <select v-model="filterBranch">
            <option :value="null">All</option>
            <option v-for="b in branchList" :key="b.branchId" :value="b.branchId">{{ b.branchName }}</option>
          </select>
        </div>
        <div class="filter-spacer" />
        <div class="per-pg">
          Items per page:
          <select v-model="perPage" @change="currentPage = 1">
            <option :value="10">10</option>
            <option :value="25">25</option>
            <option :value="50">50</option>
            <option :value="ALL_PER_PAGE">All</option>
          </select>
        </div>
      </div>

      <div class="tbl-wrap">
        <table class="cust-table" v-if="!loading">
          <thead>
            <tr>
              <th @click="sortBy('itemCode')">Code</th>
              <th @click="sortBy('category')">Category</th>
              <th @click="sortBy('name')">Name</th>
              <th @click="sortBy('price')">Price</th>
              <th @click="sortBy('status')">Status</th>
              <th @click="sortBy('branch')">Branch</th>
              <th @click="sortBy('updatedAt')">Deleted On</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in paginatedData" :key="item.id">
              <td class="mono">{{ item.itemCode }}</td>
              <td>
                <span v-if="item.category" class="cat-badge">{{ item.category.categoryName }}</span>
                <span v-else class="dim">—</span>
              </td>
              <td>{{ item.name || '—' }}</td>
              <td class="text-right">
                <span v-if="item.price" class="amt-col">₱{{ formatNumber(item.price) }}</span>
                <span v-else class="dim">—</span>
              </td>
              <td class="text-center">
                <span class="status-badge" :class="'st-' + item.status">{{ formatStatus(item.status) }}</span>
              </td>
              <td>
                <span v-if="item.branch" class="branch-badge">{{ item.branch.branchName }}</span>
                <span v-else class="dim">—</span>
              </td>
              <td class="dim">{{ formatDate(item.updatedAt) }}</td>
              <td>
                <div class="act-btns">
                  <button class="act-btn restore-btn" title="Restore" @click="confirmRestoreItem(item)">
                    <v-icon size="14">mdi-restore</v-icon>
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="filteredData.length === 0">
              <td colspan="8">
                <div class="empty-state">
                  <div class="empty-icon">
                    <v-icon size="20" color="#9B6B3A">mdi-delete-clock-outline</v-icon>
                  </div>
                  <div class="empty-title">No deleted items found</div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="loading" class="empty-state">
          <v-progress-circular indeterminate color="#9B6B3A" size="32" />
          <div class="empty-title">Loading deleted items...</div>
        </div>
      </div>

      <div class="cust-pagination" v-if="filteredData.length > 0">
        <div class="pg-info">
          Showing {{ paginationStart }}–{{ paginationEnd }} of {{ filteredData.length }}
        </div>
        <div class="pg-btns">
          <button class="pg-btn" :disabled="currentPage <= 1" @click="currentPage = 1">&laquo;</button>
          <button class="pg-btn" :disabled="currentPage <= 1" @click="currentPage--">&lsaquo;</button>
          <button
            v-for="p in visiblePages"
            :key="p"
            class="pg-btn"
            :class="{ cur: p === currentPage }"
            @click="currentPage = p"
          >{{ p }}</button>
          <button class="pg-btn" :disabled="currentPage >= totalPages" @click="currentPage++">&rsaquo;</button>
          <button class="pg-btn" :disabled="currentPage >= totalPages" @click="currentPage = totalPages">&raquo;</button>
        </div>
      </div>
    </div>

    <v-dialog v-model="dialogConfirmRestore" max-width="500">
      <v-card style="border-radius: 16px; border: 1px solid rgba(155,107,58,0.16);">
        <v-card-title class="text-h6" style="font-family: 'Cormorant Garamond', serif;">Restore Item</v-card-title>
        <v-card-text class="text-body-1" style="color: #6B4A30;">
          Restore item "{{ restoreData?.itemCode }}" back to active inventory?
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <button class="btn-cancel-proto" @click="dialogConfirmRestore = false">Cancel</button>
          <button class="btn-restore-proto" @click="confirmRestore" :disabled="restoring">
            {{ restoring ? 'Restoring...' : 'Restore' }}
          </button>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <fade-away-message-component
      displayType="variation2"
      v-model="fadeAwayMessage.show"
      :message="fadeAwayMessage.message"
      :header="fadeAwayMessage.header"
      :top="fadeAwayMessage.top"
      :type="fadeAwayMessage.type"
    />
  </v-container>
</template>

<script>
export default {
  data: () => ({
    search: "",
    filterBranch: null,
    data: [],
    branchList: [],
    loading: false,
    restoring: false,
    currentPage: 1,
    perPage: 10,
    ALL_PER_PAGE: 999999,
    sortKey: "updatedAt",
    sortDir: "desc",
    dialogConfirmRestore: false,
    restoreData: null,
    fadeAwayMessage: {
      show: false,
      type: "success",
      header: "Success",
      message: "",
      top: 10,
    },
  }),

  computed: {
    filteredData() {
      let result = [...this.data];

      if (this.filterBranch) {
        result = result.filter((it) => it.branchId === this.filterBranch);
      }

      if (this.search) {
        const q = this.search.toLowerCase();
        result = result.filter((it) =>
          [it.itemCode, it.name, it.description, it.category?.categoryName, it.branch?.branchName]
            .filter(Boolean)
            .some((f) => String(f).toLowerCase().includes(q))
        );
      }

      result.sort((a, b) => {
        let va = this.sortValue(a, this.sortKey);
        let vb = this.sortValue(b, this.sortKey);
        if (va == null) va = "";
        if (vb == null) vb = "";
        if (typeof va === "string") va = va.toLowerCase();
        if (typeof vb === "string") vb = vb.toLowerCase();
        if (va < vb) return this.sortDir === "asc" ? -1 : 1;
        if (va > vb) return this.sortDir === "asc" ? 1 : -1;
        return 0;
      });

      return result;
    },

    totalPages() {
      return Math.max(1, Math.ceil(this.filteredData.length / this.perPage));
    },

    paginatedData() {
      const start = (this.currentPage - 1) * this.perPage;
      return this.filteredData.slice(start, start + this.perPage);
    },

    paginationStart() {
      return Math.min((this.currentPage - 1) * this.perPage + 1, this.filteredData.length);
    },

    paginationEnd() {
      return Math.min(this.currentPage * this.perPage, this.filteredData.length);
    },

    visiblePages() {
      const pages = [];
      const start = Math.max(1, this.currentPage - 2);
      const end = Math.min(this.totalPages, start + 4);
      for (let i = start; i <= end; i++) pages.push(i);
      return pages;
    },
  },

  watch: {
    search() {
      this.currentPage = 1;
    },
    filterBranch() {
      this.currentPage = 1;
    },
  },

  created() {
    // Owner only — branch-scoped staff accounts get redirected out.
    if (this.$store.state.user?.branchId) {
      this.$router.replace("/employee");
    }
  },

  mounted() {
    if (!this.$store.state.user?.branchId) {
      this.initialize();
      this.loadBranches();
    }
  },

  methods: {
    sortBy(key) {
      if (this.sortKey === key) {
        this.sortDir = this.sortDir === "asc" ? "desc" : "asc";
      } else {
        this.sortKey = key;
        this.sortDir = "asc";
      }
    },

    sortValue(item, key) {
      if (key === "category") return item.category?.categoryName;
      if (key === "branch") return item.branch?.branchName;
      return item[key];
    },

    formatNumber(value) {
      if (value === null || value === undefined) return "0.00";
      return Number(value).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    formatDate(d) {
      if (!d) return "—";
      return new Date(d).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
    },

    formatStatus(status) {
      if (!status) return "";
      const labels = {
        IN_STOCK: "On Hand / Available",
        FOR_PREORDER: "For Preorder",
        PULLED_OUT: "Pull out",
        CONSIGNMENT: "Consignment",
        SOLD: "Sold",
        LAYAWAY: "Layaway",
        TRANSFERRED: "Transferred",
        RESERVED: "For Preorder",
      };
      return labels[status] ?? status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
    },

    loadBranches() {
      this.axiosCall("/branches", "GET").then((res) => {
        if (res && res.data) this.branchList = res.data;
      });
    },

    initialize() {
      this.loading = true;
      this.axiosCall("/jewelry-items/deleted", "GET")
        .then((res) => {
          if (res && res.data) this.data = res.data;
        })
        .catch(() => {
          this.fadeAwayMessage = { show: true, type: "error", header: "Error", message: "Failed to load deleted items", top: 10 };
        })
        .finally(() => {
          this.loading = false;
        });
    },

    confirmRestoreItem(item) {
      this.restoreData = item;
      this.dialogConfirmRestore = true;
    },

    confirmRestore() {
      this.restoring = true;
      this.axiosCall("/jewelry-items/" + this.restoreData.id + "/restore", "PATCH")
        .then((res) => {
          if (res && res.status === 200) {
            this.fadeAwayMessage = { show: true, type: "success", header: "Success", message: `Item "${this.restoreData.itemCode}" restored`, top: 10 };
            this.dialogConfirmRestore = false;
            this.restoreData = null;
            this.initialize();
          } else {
            this.fadeAwayMessage = { show: true, type: "error", header: "Error", message: res?.data?.message || "Failed to restore item", top: 10 };
          }
        })
        .catch((e) => {
          this.fadeAwayMessage = { show: true, type: "error", header: "Error", message: e?.response?.data?.message || "Failed to restore item", top: 10 };
        })
        .finally(() => {
          this.restoring = false;
        });
    },
  },
};
</script>

<style scoped>
.theia-view { font-family: 'Outfit', sans-serif; color: #3A2515; position: relative; z-index: 1; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 18px; }
.page-heading { font-family: 'Cormorant Garamond', serif; font-size: 24px; font-weight: 500; color: #3A2515; }
.page-sub { font-size: 12px; color: #9A7858; margin-top: 2px; }
.header-actions { display: flex; align-items: center; gap: 10px; }
.search-wrap { display: flex; align-items: center; gap: 8px; background: #FDFAF6; border: 1px solid rgba(155,107,58,0.16); border-radius: 9px; padding: 8px 13px; box-shadow: 0 1px 6px rgba(80,30,10,0.08); min-width: 210px; }
.search-input-proto { border: none; background: none; outline: none; font-size: 13px; font-family: 'Outfit'; color: #3A2515; width: 100%; }
.search-input-proto::placeholder { color: #9A7858; }
.cust-table-card { background: #FDFAF6; border: 1px solid rgba(155,107,58,0.16); border-radius: 16px; box-shadow: 0 2px 14px rgba(80,30,10,0.08); overflow: hidden; }
.filter-row { display: flex; align-items: center; gap: 12px; padding: 12px 18px; border-bottom: 1px solid rgba(155,107,58,0.16); background: #F5EFE4; flex-wrap: wrap; }
.filter-spacer { flex: 1; }
.per-pg { display: flex; align-items: center; gap: 7px; font-size: 12px; color: #9A7858; }
.per-pg select { border: 1px solid rgba(155,107,58,0.16); border-radius: 7px; background: #FDFAF6; color: #3A2515; font-family: 'Outfit'; font-size: 12px; padding: 4px 8px; outline: none; cursor: pointer; }

.tbl-wrap { overflow-x: auto; }
.cust-table { width: 100%; border-collapse: collapse; font-size: 13px; min-width: 900px; }
.cust-table thead th {
  text-align: left; padding: 10px 16px; font-size: 10px; letter-spacing: 0.13em;
  text-transform: uppercase; color: #9A7858; font-weight: 600; background: #F5EFE4;
  white-space: nowrap; cursor: pointer; user-select: none;
}
.cust-table thead th:hover { color: #9B6B3A; }
.cust-table tbody tr { border-top: 1px solid rgba(155,107,58,0.16); transition: background 0.1s; }
.cust-table tbody tr:hover { background: #EDE0CC; }
.cust-table tbody td { padding: 11px 16px; color: #3A2515; white-space: nowrap; vertical-align: middle; }

td.mono { font-family: monospace; font-size: 12px; color: #9B6B3A; font-weight: 600; }
.dim { color: #9A7858; font-size: 12px; }
.text-right { text-align: right; }
.text-center { text-align: center; }
.amt-col { font-weight: 600; color: #9B6B3A; }

.cat-badge {
  display: inline-block; padding: 3px 10px; border-radius: 20px;
  font-size: 11px; font-weight: 500; background: rgba(155,107,58,0.08); color: #9A7858;
}
.branch-badge {
  display: inline-block; padding: 3px 10px; border-radius: 20px;
  font-size: 11px; font-weight: 500; border: 1px solid rgba(155,107,58,0.3); color: #9B6B3A;
}
.status-badge {
  display: inline-block; padding: 3px 10px; border-radius: 20px;
  font-size: 11px; font-weight: 500; text-transform: capitalize;
}
.st-IN_STOCK { background: rgba(61,122,90,0.1); color: #3D7A5A; }
.st-SOLD { background: rgba(91,124,156,0.12); color: #5B7C9C; }
.st-TRANSFERRED { background: rgba(204,122,53,0.12); color: #C4720E; }
.st-CONSIGNMENT { background: rgba(140,110,180,0.14); color: #7A569B; }
.st-LAYAWAY { background: rgba(70,150,160,0.12); color: #2E8E9C; }
.st-INSTALLMENT { background: rgba(139,111,160,0.14); color: #8B6FA0; }
.st-PULLED_OUT { background: rgba(120,120,140,0.12); color: #5A5A72; }
.st-RESERVED { background: rgba(196,148,85,0.15); color: #9B6B3A; }

.act-btns { display: flex; align-items: center; gap: 4px; }
.act-btn {
  width: 27px; height: 27px; border-radius: 7px; border: 1px solid rgba(155,107,58,0.16);
  background: #F5EFE4; display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all 0.12s; color: #9A7858;
}
.act-btn.restore-btn:hover { border-color: rgba(61,122,90,0.4); color: #3D7A5A; background: rgba(61,122,90,0.08); }

.cust-pagination {
  display: flex; align-items: center; justify-content: space-between;
  padding: 11px 18px; border-top: 1px solid rgba(155,107,58,0.16); background: #F5EFE4;
}
.pg-info { font-size: 12px; color: #9A7858; }
.pg-btns { display: flex; align-items: center; gap: 3px; }
.pg-btn {
  width: 28px; height: 28px; border-radius: 7px; border: 1px solid rgba(155,107,58,0.16);
  background: #FDFAF6; color: #9A7858; font-size: 13px; display: flex; align-items: center;
  justify-content: center; cursor: pointer; transition: all 0.12s; font-family: 'Outfit', sans-serif;
}
.pg-btn:hover:not([disabled]) { border-color: #C49455; color: #9B6B3A; background: #EDE0CC; }
.pg-btn[disabled] { opacity: 0.3; cursor: default; }
.pg-btn.cur { background: #9B6B3A; color: #FDFAF6; border-color: #9B6B3A; font-weight: 600; }

.empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 52px 20px; gap: 10px; color: #9A7858; }
.empty-icon { width: 48px; height: 48px; border-radius: 13px; background: #EDE0CC; display: flex; align-items: center; justify-content: center; }
.empty-title { font-size: 14px; font-weight: 500; color: #6B4A30; }

.btn-cancel-proto {
  background: none; border: 1px solid rgba(155,107,58,0.16); padding: 8px 16px; border-radius: 8px;
  font-size: 13px; font-family: 'Outfit', sans-serif; color: #9A7858; cursor: pointer; transition: all 0.12s; margin-right: 8px;
}
.btn-cancel-proto:hover { border-color: rgba(155,107,58,0.35); color: #6B4A30; }
.btn-restore-proto {
  background: #3D7A5A; color: #FDFAF6; border: none; padding: 8px 20px; border-radius: 8px;
  font-size: 13px; font-weight: 600; font-family: 'Outfit', sans-serif; cursor: pointer; transition: background 0.12s;
}
.btn-restore-proto:hover { background: #4A9470; }
</style>
