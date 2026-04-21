<template>
  <div class="cute-container">
    <h1 class="cute-title">Customer Management</h1>

    <div v-if="!role" class="login-box">
      <input v-model="username" type="text" placeholder="Username" class="cute-input" autocomplete="off">
      <input v-model="password" type="password" placeholder="Password" class="cute-input" autocomplete="off">
      <button @click="login" class="cute-btn-pink">Login</button>
      <p class="message">{{ message }}</p>
    </div>

    <div v-if="role" class="dashboard-wrap">
      <h2 class="cute-role">
        Welcome, {{ currentUser }} (Role: {{ role }})
        <button @click="logout" class="cute-btn-red logout-btn">Logout</button>
      </h2>

      <div v-if="canEdit" class="add-customer-box">
        <input v-model="newCustomer.Gender" placeholder="Gender" class="cute-input">
        <input v-model="newCustomer.Name" placeholder="Name" class="cute-input">
        <input v-model="newCustomer.Email" placeholder="Email" class="cute-input">
        <input v-model="newCustomer.Members" placeholder="Members" class="cute-input">
        <input v-model="newCustomer.Date_of_Birth" placeholder="Birthday (YYYY-MM-DD)" class="cute-input">
        <input v-model="newCustomer.Phone_Number" placeholder="Phone" class="cute-input">
        <input v-model="newCustomer.Date" placeholder="Date Registered" class="cute-input">
        <input v-model="newCustomer.Village" placeholder="Village" class="cute-input">
        <input v-model="newCustomer.City" placeholder="City" class="cute-input">
        <input v-model="newCustomer.Province" placeholder="Province" class="cute-input">
        <input v-model="newCustomer.Country" placeholder="Country" class="cute-input">
        <input v-model.number="newCustomer.Balance" placeholder="Balance" type="number" class="cute-input">

        <select v-model="newCustomer.Currency" class="cute-input">
          <option value="LAK">LAK</option>
          <option value="USD">USD</option>
          <option value="THB">THB</option>
          <option value="VND">VND</option>
        </select>

        <button @click="addCustomer" class="cute-btn-green">Add Customer</button>
      </div>

      <div class="search-box">
        <input v-model="searchQuery" placeholder="Search Customer..." class="cute-input search-input">
      </div>

      <div v-if="customers.length" class="table-card">
        <div class="table-head">
          <h3>Customer List</h3>
          <button @click="exportExcel" class="cute-btn-green export-btn">Export to Excel</button>
        </div>
        <div class="table-box">
        <table class="cute-table">
          <thead>
            <tr>
              <th v-for="key in tableHeaders" :key="key">{{ key }}</th>
              <th>Balance</th>
              <th>Age</th>
              <th v-if="canEdit" class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(c, index) in filteredCustomers" :key="c._id" :class="index % 2 === 0 ? 'row-pink' : 'row-white'">
              <td v-for="key in tableHeaders" :key="`${c._id}-${key}`">{{ c[key] }}</td>
              <td style="text-align: center;">{{ formatCurrency(c.Balance, c.Currency) }}</td>
              <td style="text-align: center;">{{ getAge(c.Date_of_Birth) }}</td>
              <td v-if="canEdit" class="actions-col" style="text-align: center;">
                <button @click="edit(c)" class="action-btn action-edit">Edit</button>
                <button v-if="isAdmin" @click="del(c)" class="action-btn action-remove">Remove</button>
              </td>
            </tr>
          </tbody>
        </table>
        </div>

        <div class="cute-stats">
          <h3>Customer Statistics</h3>
          <p>Total Customers: {{ customers.length }}</p>
          <p>Male: {{ genderCount.Male }} | Female: {{ genderCount.Female }}</p>
          <p>Members - Yes: {{ memberCount.Yes }} | No: {{ memberCount.No }} | Other: {{ memberCount.Other }}</p>
          <p>Average Age: {{ averageAge }} years</p>
          <p>Total Countries: {{ countryCount }}</p>
          <ul>
            <li v-for="(count, country) in countryStats" :key="country">{{ country }}: {{ count }} customers</li>
          </ul>
          <div style="max-width: 500px; margin: auto;">
            <canvas id="genderChart"></canvas>
          </div>
          <div style="max-width: 500px; margin: auto; margin-top: 20px;">
            <canvas id="countryChart"></canvas>
          </div>
          <div style="max-width: 500px; margin: auto; margin-top: 20px;">
            <canvas id="memberChart"></canvas>
          </div>
        </div>
      </div>

      <div v-else class="empty-state">
        <h3>No Customer Data Yet</h3>
        <p>Add your first customer using the form above.</p>
      </div>
    </div>

    <div v-if="showEditModal" class="edit-modal-backdrop" @click.self="closeEditModal">
      <div class="edit-modal">
        <h3>Edit Customer</h3>
        <p class="edit-subtitle">Update fields and save changes</p>

        <div class="edit-grid">
          <div v-for="field in editFields" :key="field" class="edit-field">
            <label>{{ formatFieldLabel(field) }}</label>

            <select v-if="field === 'Currency'" v-model="editForm[field]" class="cute-input">
              <option value="LAK">LAK</option>
              <option value="USD">USD</option>
              <option value="THB">THB</option>
              <option value="VND">VND</option>
            </select>

            <input
              v-else-if="field === 'Balance'"
              v-model.number="editForm[field]"
              type="number"
              class="cute-input"
            >

            <input
              v-else
              v-model="editForm[field]"
              type="text"
              class="cute-input"
            >
          </div>
        </div>

        <div class="edit-actions">
          <button @click="closeEditModal" class="cute-btn-red">Cancel</button>
          <button @click="saveEdit" class="cute-btn-green">Save Changes</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export default {
  data() {
    return {
      username: '',
      password: '',
      role: '',
      message: '',
      currentUser: '',
      customers: [],
      tableHeaders: [],
      searchQuery: '',
      showEditModal: false,
      editCustomerId: '',
      editFields: [],
      editForm: {},
      genderChart: null,
      countryChart: null,
      memberChart: null,
      newCustomer: {
        Gender: '',
        Name: '',
        Email: '',
        Members: '',
        Date_of_Birth: '',
        Phone_Number: '',
        Date: '',
        Village: '',
        City: '',
        Province: '',
        Country: '',
        Balance: 0,
        Currency: 'LAK',
      },
    };
  },
  computed: {
    roleLower() {
      return String(this.role || '').toLowerCase();
    },
    canEdit() {
      return this.roleLower === 'admin' || this.roleLower === 'editor';
    },
    isAdmin() {
      return this.roleLower === 'admin';
    },
    filteredCustomers() {
      if (!this.searchQuery) return this.customers;
      const q = this.searchQuery.toLowerCase();
      return this.customers.filter((c) =>
        Object.values(c).some((v) => String(v).toLowerCase().includes(q)),
      );
    },
    genderCount() {
      let male = 0;
      let female = 0;
      this.customers.forEach((c) => {
        const gender = (c.Gender || '').toLowerCase();
        if (gender === 'male') male += 1;
        if (gender === 'female') female += 1;
      });
      return { Male: male, Female: female };
    },
    averageAge() {
      const ages = this.customers
        .map((c) => {
          if (!c.Date_of_Birth) return null;
          const dob = new Date(c.Date_of_Birth);
          if (isNaN(dob)) return null;
          return Math.floor((Date.now() - dob.getTime()) / (1000 * 60 * 60 * 24 * 365.25));
        })
        .filter((a) => a !== null);

      if (ages.length === 0) return 0;
      return Math.round(ages.reduce((a, b) => a + b, 0) / ages.length);
    },
    countryStats() {
      const stats = {};
      this.customers.forEach((c) => {
        if (c.Country) {
          const country = c.Country.trim();
          stats[country] = (stats[country] || 0) + 1;
        }
      });
      return stats;
    },
    countryCount() {
      return Object.keys(this.countryStats).length;
    },
    memberCount() {
      let yes = 0;
      let no = 0;
      let other = 0;

      this.customers.forEach((c) => {
        const value = String(c.Members || '').trim().toLowerCase();
        if (value === 'yes') yes += 1;
        else if (value === 'no') no += 1;
        else other += 1;
      });

      return { Yes: yes, No: no, Other: other };
    },
  },
  methods: {
    async login() {
      try {
        const res = await axios.post(`${API_BASE_URL}/login`, {
          username: this.username,
          password: this.password,
        });
        this.role = res.data.role;
        this.currentUser = res.data.username;
        this.message = res.data.message || 'Login successful';
        this.password = '';
        localStorage.setItem('role', this.role);
        localStorage.setItem('currentUser', this.currentUser);
        await this.fetchCustomers();
      } catch (err) {
        this.message = err.response?.data?.message || 'Error';
        this.password = '';
      }
    },
    async fetchCustomers() {
      try {
        const res = await axios.get(`${API_BASE_URL}/customer`);
        this.customers = (res.data || []).map((c) => ({
          ...c,
          Balance: Number((c.Balance ?? c.balance ?? 0).toString().replace(/\./g, '')),
          Currency: c.Currency || 'LAK',
        }));

        if (this.customers.length > 0) {
          const headers = new Set();
          this.customers.forEach((c) => {
            Object.keys(c).forEach((k) => {
              if (k !== '_id' && k !== 'Balance') headers.add(k);
            });
          });
          this.tableHeaders = Array.from(headers);
        } else {
          this.tableHeaders = [];
        }
      } catch (err) {
        alert('Cannot fetch customers');
      }
    },
    async addCustomer() {
      if (!this.newCustomer.Name) return alert('Enter Name!');
      try {
        await axios.post(`${API_BASE_URL}/customer/add`, { ...this.newCustomer, role: this.role });
        this.newCustomer = {
          Gender: '',
          Name: '',
          Email: '',
          Members: '',
          Date_of_Birth: '',
          Phone_Number: '',
          Date: '',
          Village: '',
          City: '',
          Province: '',
          Country: '',
          Balance: 0,
          Currency: 'LAK',
        };
        await this.fetchCustomers();
        alert('Customer added');
      } catch (err) {
        alert(err.response?.data?.message || 'Error');
      }
    },
    edit(c) {
      this.editCustomerId = c._id;
      const form = {};
      const fields = [];
      Object.keys(c).forEach((key) => {
        if (key === '_id') return;
        form[key] = c[key] ?? '';
        fields.push(key);
      });
      this.editForm = form;
      this.editFields = fields;
      this.showEditModal = true;
    },
    closeEditModal() {
      this.showEditModal = false;
      this.editCustomerId = '';
      this.editFields = [];
      this.editForm = {};
    },
    formatFieldLabel(field) {
      return String(field).replaceAll('_', ' ');
    },
    async saveEdit() {
      if (!this.editCustomerId) return;
      try {
        await axios.put(`${API_BASE_URL}/customer/update/${this.editCustomerId}`, {
          ...this.editForm,
          role: this.role,
        });
        await this.fetchCustomers();
        this.closeEditModal();
        alert('Customer updated');
      } catch (err) {
        alert(err.response?.data?.message || 'Error');
      }
    },
    async del(c) {
      if (!confirm('Are you sure?')) return;
      try {
        await axios.delete(`${API_BASE_URL}/customer/delete/${c._id}`, { data: { role: this.role } });
        await this.fetchCustomers();
        alert('Customer deleted');
      } catch (err) {
        alert(err.response?.data?.message || 'Error');
      }
    },
    getAge(dob) {
      if (!dob) return '0';
      let birth = new Date(dob);

      if (isNaN(birth)) {
        const parts = String(dob).split(/[-/]/);
        if (parts.length === 3) {
          let day;
          let month;
          let year;
          if (parts[0].length === 4) {
            year = parts[0];
            month = parts[1];
            day = parts[2];
          } else {
            day = parts[0];
            month = parts[1];
            year = parts[2];
          }
          birth = new Date(`${year}-${month}-${day}`);
        }
      }

      if (isNaN(birth)) return '0';
      return Math.floor((Date.now() - birth.getTime()) / (1000 * 60 * 60 * 24 * 365.25));
    },
    logout() {
      this.role = '';
      this.currentUser = '';
      this.username = '';
      this.password = '';
      this.message = 'Logged out';
      localStorage.removeItem('role');
      localStorage.removeItem('currentUser');
    },
    exportExcel() {
      if (!this.filteredCustomers.length) return alert('No customers to export');
      const data = this.filteredCustomers.map((c) => {
        const copy = { ...c };
        delete copy._id;
        return copy;
      });

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Customers');
      const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      saveAs(
        new Blob([buf], { type: 'application/octet-stream' }),
        `Customers_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
    },
    renderCharts() {
      if (this.genderChart) this.genderChart.destroy();
      if (this.countryChart) this.countryChart.destroy();
      if (this.memberChart) this.memberChart.destroy();

      const ctx1 = document.getElementById('genderChart');
      if (ctx1) {
        this.genderChart = new Chart(ctx1, {
          type: 'pie',
          data: {
            labels: ['Male', 'Female'],
            datasets: [
              {
                data: [this.genderCount.Male, this.genderCount.Female],
                backgroundColor: ['#36A2EB', '#FF6384'],
              },
            ],
          },
        });
      }

      const ctx2 = document.getElementById('countryChart');
      if (ctx2) {
        this.countryChart = new Chart(ctx2, {
          type: 'bar',
          data: {
            labels: Object.keys(this.countryStats),
            datasets: [
              {
                label: 'Customers by Country',
                data: Object.values(this.countryStats),
                backgroundColor: '#4CAF50',
              },
            ],
          },
          options: {
            responsive: true,
            plugins: { legend: { display: false } },
          },
        });
      }

      const ctx3 = document.getElementById('memberChart');
      if (ctx3) {
        this.memberChart = new Chart(ctx3, {
          type: 'doughnut',
          data: {
            labels: ['Yes', 'No', 'Other'],
            datasets: [
              {
                data: [this.memberCount.Yes, this.memberCount.No, this.memberCount.Other],
                backgroundColor: ['#22c55e', '#f97316', '#a855f7'],
              },
            ],
          },
          options: {
            responsive: true,
            plugins: { legend: { position: 'top' } },
          },
        });
      }
    },
    formatCurrency(value, currency = 'LAK') {
      if (value == null || isNaN(value)) return '0';
      try {
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency,
          minimumFractionDigits: 0,
        }).format(value);
      } catch {
        return `${value} ${currency}`;
      }
    },
  },
  watch: {
    customers() {
      this.$nextTick(() => this.renderCharts());
    },
  },
  mounted() {
    const savedRole = localStorage.getItem('role');
    const savedUser = localStorage.getItem('currentUser');
    if (savedRole && savedUser) {
      this.role = savedRole;
      this.currentUser = savedUser;
      this.fetchCustomers();
    }
  },
};
</script>

<style scoped>
html,
body {
  height: 100%;
  margin: 0;
}

.cute-container {
  font-family: "Baloo 2", "Comic Sans MS", cursive;
  background:
    radial-gradient(circle at top right, rgba(255, 255, 255, 0.35), transparent 40%),
    linear-gradient(135deg, #b8dbf0 0%, #f6bdd8 100%);
  border-radius: 0;
  box-shadow: none;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 20px;
  box-sizing: border-box;
  width: 100%;
}

.cute-title {
  color: #f054a5;
  text-align: center;
  font-size: clamp(2rem, 3vw, 3.2rem);
  margin-bottom: 20px;
  text-shadow: 0 1px 0 #fff, 0 8px 18px rgba(240, 84, 165, 0.25);
}

.login-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 20px;
  background: linear-gradient(145deg, rgba(235, 244, 255, 0.95), rgba(255, 226, 246, 0.95));
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 18px;
  box-shadow: 0 18px 34px rgba(90, 104, 130, 0.18);
  width: min(100%, 620px);
}

.cute-input {
  padding: 12px 18px;
  border-radius: 15px;
  border: 1px solid #f5a9c7;
  background: rgba(255, 255, 255, 0.85);
  outline: none;
  font-size: 1.1em;
  width: 100%;
  transition: 0.25s ease;
  box-sizing: border-box;
}

.cute-input:focus {
  border-color: #f054a5;
  box-shadow: 0 0 0 3px rgba(240, 84, 165, 0.2);
  background: #fff;
}

.cute-btn-pink,
.cute-btn-green,
.cute-btn-red {
  border: none;
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 0.95em;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
  font-weight: 700;
}

.cute-btn-pink:hover,
.cute-btn-green:hover,
.cute-btn-red:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 16px rgba(0, 0, 0, 0.12);
}

.cute-btn-pink {
  background: linear-gradient(135deg, #f85fb2, #f1459f);
  color: white;
  margin-top: 5px;
}

.cute-btn-pink:hover {
  opacity: 0.95;
}

.cute-btn-green {
  background: linear-gradient(135deg, #2ecc49, #25ba40);
  color: white;
}

.cute-btn-green:hover {
  opacity: 0.95;
}

.cute-btn-red {
  background: linear-gradient(135deg, #ff5f1a, #ff4d00);
  color: white;
}

.cute-btn-red:hover {
  opacity: 0.95;
}

.cute-role {
  color: #25b444;
  text-align: center;
  margin: 10px 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.add-customer-box {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
  margin-bottom: 15px;
  width: 100%;
}

.add-customer-box .cute-btn-green {
  grid-column: 1 / -1;
  justify-self: center;
}

.dashboard-wrap {
  width: min(1500px, 100%);
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(5px);
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 22px;
  padding: 20px;
  box-shadow: 0 16px 26px rgba(80, 96, 130, 0.16);
}

.search-box {
  text-align: center;
  margin: 10px 0 14px;
}

.search-box .cute-input {
  width: min(100%, 520px);
}

.search-input {
  border-radius: 16px;
}

.table-card {
  border-radius: 18px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.6);
}

.table-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.75);
  border-bottom: 1px solid #f5b5ce;
}

.table-head h3 {
  color: #475569;
  font-size: 1.05rem;
}

.export-btn {
  font-size: 0.88rem;
}

.table-box {
  width: 100%;
  overflow-x: auto;
}

.cute-table {
  width: 100%;
  min-width: 980px;
  border-collapse: collapse;
  margin-top: 0;
  background: rgba(255, 255, 255, 0.96);
  color: #1f2937;
  border: 1px solid #ffb6c1;
}

.cute-table th,
.cute-table td {
  padding: 6px 8px;
  text-align: left;
  border: 1px solid #ffb6c1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 200px;
  font-size: 0.95rem;
}

.cute-table th {
  background: #fff5fb;
  color: #475569;
  font-weight: 700;
  font-size: 0.9rem;
}

.cute-table td {
  color: #111827;
  font-weight: 500;
}

.cute-table .actions-col {
  position: sticky;
  right: 0;
  z-index: 2;
  min-width: 190px;
}

.cute-table th.actions-col {
  z-index: 3;
  background: #fff5fb;
}

.row-pink td.actions-col {
  background: #ffe4e1;
}

.row-white td.actions-col {
  background: #fff0f5;
}

.row-pink {
  background: #ffecef;
}

.row-white {
  background: #fff8fb;
}

.cute-table tbody tr:hover {
  background: #ffe2ee;
}

.action-btn {
  border: none;
  border-radius: 999px;
  padding: 8px 14px;
  font-size: 0.9rem;
  font-weight: 700;
  color: #fff;
  cursor: pointer;
  margin: 2px 4px;
  transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}

.action-edit {
  background: linear-gradient(135deg, #2ecc49, #22b33b);
}

.action-remove {
  background: linear-gradient(135deg, #ff5f1a, #ff4d00);
}

.action-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 14px rgba(0, 0, 0, 0.14);
  opacity: 0.96;
}

.cute-stats {
  background: linear-gradient(145deg, #eaf6ff, #fff0f8);
  border-top: 1px solid #f7bdd4;
  padding: 15px;
  border-radius: 0;
  box-shadow: none;
  margin-top: 0;
}

.message {
  color: #ff4500;
  font-weight: bold;
  margin-top: 5px;
}

.logout-btn {
  margin-left: 0;
}

.empty-state {
  width: min(700px, 100%);
  margin: 8px auto 0;
  text-align: center;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.85), rgba(255, 238, 247, 0.85));
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 16px;
  padding: 22px 16px;
  color: #475569;
}

.edit-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(15, 23, 42, 0.35);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.edit-modal {
  width: min(980px, 96vw);
  max-height: 88vh;
  overflow: auto;
  border-radius: 18px;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.95), rgba(255, 236, 248, 0.95));
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 24px 40px rgba(31, 41, 55, 0.22);
  padding: 18px;
}

.edit-modal h3 {
  margin: 0;
  color: #f054a5;
  font-size: 1.45rem;
}

.edit-subtitle {
  margin: 4px 0 12px;
  color: #64748b;
}

.edit-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}

.edit-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.edit-field label {
  color: #475569;
  font-size: 0.85rem;
  font-weight: 700;
  padding-left: 2px;
  text-transform: capitalize;
}

.edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 14px;
}

@media (max-width: 600px) {
  .cute-container {
    border-radius: 0;
    padding: 12px;
  }

  .cute-title {
    font-size: 1.5em;
  }

  .cute-btn-pink,
  .cute-btn-green,
  .cute-btn-red {
    font-size: 0.9em;
    padding: 8px 14px;
  }

  .add-customer-box {
    grid-template-columns: 1fr;
  }

  .cute-table th,
  .cute-table td {
    max-width: 120px;
  }
}

@media (min-width: 1100px) {
  .cute-container {
    padding: 36px;
  }

  .login-box {
    padding: 28px;
  }

  .cute-input {
    font-size: 1.2em;
    padding: 14px 20px;
  }

  .cute-btn-pink,
  .cute-btn-green,
  .cute-btn-red {
    font-size: 1.05em;
    padding: 12px 24px;
  }
}
</style>
