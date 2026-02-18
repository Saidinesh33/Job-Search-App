// API Configuration - Using Remotive API (free, no key required)
const API_BASE_URL = 'https://remotive.com/api/remote-jobs';

// State Management
let allJobs = [];
let filteredJobs = [];
let currentPage = 1;
const jobsPerPage = 12;
let favorites = JSON.parse(localStorage.getItem('favorites')) || [];
let searchTimeout;

// DOM Elements
const searchInput = document.getElementById('searchInput');
const locationInput = document.getElementById('locationInput');
const searchBtn = document.getElementById('searchBtn');
const jobsGrid = document.getElementById('jobsGrid');
const loadingSkeletons = document.getElementById('loadingSkeletons');
const resultsCount = document.getElementById('resultsCount');
const resultsTitle = document.getElementById('resultsTitle');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const pageInfo = document.getElementById('pageInfo');
const themeToggle = document.getElementById('themeToggle');
const favoritesBtn = document.getElementById('favoritesBtn');
const favCount = document.getElementById('favCount');
const clearFilters = document.getElementById('clearFilters');
const jobModal = document.getElementById('jobModal');
const favoritesModal = document.getElementById('favoritesModal');
const toast = document.getElementById('toast');

// Filter Elements
const jobTypeFilters = document.querySelectorAll('.job-type-filter');
const categoryFilter = document.getElementById('categoryFilter');
const experienceFilter = document.getElementById('experienceFilter');
const minSalary = document.getElementById('minSalary');
const maxSalary = document.getElementById('maxSalary');
const sortFilter = document.getElementById('sortFilter');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    attachEventListeners();
    loadLastSearch();
});

function initializeApp() {
    updateFavoritesCount();
    fetchJobs();
}

// Event Listeners
function attachEventListeners() {
    searchBtn.addEventListener('click', handleSearch);
    searchInput.addEventListener('input', debounceSearch);
    locationInput.addEventListener('input', debounceSearch);
    
    jobTypeFilters.forEach(filter => {
        filter.addEventListener('change', applyFilters);
    });
    
    categoryFilter.addEventListener('change', applyFilters);
    experienceFilter.addEventListener('change', applyFilters);
    minSalary.addEventListener('input', debounceFilter);
    maxSalary.addEventListener('input', debounceFilter);
    sortFilter.addEventListener('change', applyFilters);
    
    clearFilters.addEventListener('click', resetFilters);
    themeToggle.addEventListener('click', toggleTheme);
    favoritesBtn.addEventListener('click', showFavorites);
    
    prevBtn.addEventListener('click', () => changePage(-1));
    nextBtn.addEventListener('click', () => changePage(1));
    
    // Modal close handlers
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', closeModals);
    });
    
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModals();
        });
    });
}

// API Functions
async function fetchJobs() {
    try {
        showLoading(true);
        const response = await fetch(API_BASE_URL);
        
        if (!response.ok) throw new Error('Failed to fetch jobs');
        
        const data = await response.json();
        allJobs = data.jobs || [];
        filteredJobs = [...allJobs];
        
        applyFilters();
        showToast('Jobs loaded successfully!');
    } catch (error) {
        console.error('Error fetching jobs:', error);
        showToast('Error loading jobs. Please try again.', 'error');
        showLoading(false);
        displayEmptyState();
    }
}

// Search & Filter Functions
function handleSearch() {
    saveLastSearch();
    applyFilters();
}

function debounceSearch() {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        applyFilters();
    }, 500);
}

function debounceFilter() {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        applyFilters();
    }, 300);
}

function applyFilters() {
    const searchTerm = searchInput.value.toLowerCase().trim();
    const location = locationInput.value.toLowerCase().trim();
    const selectedJobTypes = Array.from(jobTypeFilters)
        .filter(cb => cb.checked)
        .map(cb => cb.value);
    const category = categoryFilter.value.toLowerCase();
    const experience = experienceFilter.value.toLowerCase();
    const minSal = parseInt(minSalary.value) || 0;
    const maxSal = parseInt(maxSalary.value) || Infinity;
    
    filteredJobs = allJobs.filter(job => {
        const matchesSearch = !searchTerm || 
            job.title.toLowerCase().includes(searchTerm) ||
            job.company_name.toLowerCase().includes(searchTerm) ||
            (job.description && job.description.toLowerCase().includes(searchTerm));
        
        const matchesLocation = !location || 
            (job.candidate_required_location && job.candidate_required_location.toLowerCase().includes(location));
        
        const matchesJobType = selectedJobTypes.length === 0 || 
            selectedJobTypes.some(type => {
                if (type === 'remote') return true;
                if (type === 'full_time') return job.job_type && job.job_type.toLowerCase().includes('full');
                if (type === 'part_time') return job.job_type && job.job_type.toLowerCase().includes('part');
                if (type === 'contract') return job.job_type && job.job_type.toLowerCase().includes('contract');
                return false;
            });
        
        const matchesCategory = !category || 
            (job.category && job.category.toLowerCase().includes(category));
        
        const matchesExperience = !experience || 
            (job.title.toLowerCase().includes(experience) || 
             (job.description && job.description.toLowerCase().includes(experience)));
        
        const jobSalary = extractSalary(job);
        const matchesSalary = jobSalary >= minSal && jobSalary <= maxSal;
        
        return matchesSearch && matchesLocation && matchesJobType && 
               matchesCategory && matchesExperience && matchesSalary;
    });
    
    sortJobs();
    currentPage = 1;
    displayJobs();
}

function sortJobs() {
    const sortValue = sortFilter.value;
    
    filteredJobs.sort((a, b) => {
        switch(sortValue) {
            case 'newest':
                return new Date(b.publication_date) - new Date(a.publication_date);
            case 'oldest':
                return new Date(a.publication_date) - new Date(b.publication_date);
            case 'salary_high':
                return extractSalary(b) - extractSalary(a);
            case 'salary_low':
                return extractSalary(a) - extractSalary(b);
            default:
                return 0;
        }
    });
}

function extractSalary(job) {
    if (!job.salary) return 0;
    const salaryStr = job.salary.toString();
    const numbers = salaryStr.match(/\d+/g);
    if (numbers && numbers.length > 0) {
        return parseInt(numbers[0]);
    }
    return 0;
}

function resetFilters() {
    searchInput.value = '';
    locationInput.value = '';
    jobTypeFilters.forEach(cb => cb.checked = false);
    categoryFilter.value = '';
    experienceFilter.value = '';
    minSalary.value = '';
    maxSalary.value = '';
    sortFilter.value = 'newest';
    
    filteredJobs = [...allJobs];
    currentPage = 1;
    displayJobs();
    showToast('Filters cleared');
}

// Display Functions
function displayJobs() {
    showLoading(false);
    
    if (filteredJobs.length === 0) {
        displayEmptyState();
        return;
    }
    
    const startIndex = (currentPage - 1) * jobsPerPage;
    const endIndex = startIndex + jobsPerPage;
    const jobsToDisplay = filteredJobs.slice(startIndex, endIndex);
    
    jobsGrid.innerHTML = jobsToDisplay.map(job => createJobCard(job)).join('');
    
    updatePagination();
    updateResultsCount();
    
    // Attach event listeners to job cards
    document.querySelectorAll('.job-card').forEach(card => {
        const jobId = card.dataset.jobId;
        const job = allJobs.find(j => j.id.toString() === jobId);
        
        card.querySelector('.view-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            showJobDetails(job);
        });
        
        card.querySelector('.bookmark-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleFavorite(job);
        });
    });
}

function createJobCard(job) {
    const isFavorite = favorites.some(fav => fav.id === job.id);
    const companyLogo = (job.company_logo && job.company_logo.startsWith('http')) ? `<img src="${job.company_logo}" alt="${job.company_name}" style="width:100%;height:100%;object-fit:contain;border-radius:12px;">` : '🏢';
    const location = job.candidate_required_location || 'Remote';
    const jobType = job.job_type || 'Full-time';
    const salary = job.salary || 'Not specified';
    const description = stripHtml(job.description || '').substring(0, 150) + '...';
    const postedDate = formatDate(job.publication_date);
    
    return `
        <div class="job-card" data-job-id="${job.id}">
            <button class="bookmark-btn ${isFavorite ? 'active' : ''}">
                ${isFavorite ? '★' : '☆'}
            </button>
            <div class="job-card-header">
                <div class="company-logo">${companyLogo}</div>
                <div class="job-info">
                    <h3 class="job-title">${job.title}</h3>
                    <p class="company-name">${job.company_name}</p>
                </div>
            </div>
            <div class="job-meta">
                <span class="badge badge-type">${jobType}</span>
                <span class="badge badge-location">📍 ${location}</span>
                ${salary !== 'Not specified' ? `<span class="badge badge-salary">💰 ${salary}</span>` : ''}
            </div>
            <p class="job-description">${description}</p>
            <div class="job-footer">
                <span class="posted-date">${postedDate}</span>
                <button class="view-btn">View Details</button>
            </div>
        </div>
    `;
}

function showJobDetails(job) {
    const modalBody = document.getElementById('modalBody');
    const rawDescription = stripHtml(job.description || 'No description available');
    const description = rawDescription.length > 600 ? rawDescription.substring(0, 600) + '...' : rawDescription;
    const location = job.candidate_required_location || 'Remote';
    const jobType = job.job_type || 'Full-time';
    const salary = job.salary || 'Not specified';
    
    modalBody.innerHTML = `
        <div class="modal-header">
            <h2 class="modal-title">${job.title}</h2>
            <p class="modal-company">${job.company_name}</p>
            <div class="modal-tags">
                <span class="badge badge-type">${jobType}</span>
                <span class="badge badge-location">📍 ${location}</span>
                ${salary !== 'Not specified' ? `<span class="badge badge-salary">💰 ${salary}</span>` : ''}
            </div>
        </div>
        <div class="modal-section">
            <h3>Job Description</h3>
            <div>${description}</div>
        </div>
        <div class="modal-section">
            <h3>Company Information</h3>
            <p><strong>Company:</strong> ${job.company_name}</p>
            <p><strong>Location:</strong> ${location}</p>
            ${job.category ? `<p><strong>Category:</strong> ${job.category}</p>` : ''}
        </div>
        <button class="apply-btn" onclick="window.open('${job.url}', '_blank')">
            Apply Now →
        </button>
    `;
    
    jobModal.classList.add('show');
}

function displayEmptyState() {
    jobsGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px;">
            <h3 style="font-size: 24px; margin-bottom: 12px;">No jobs found</h3>
            <p style="color: var(--text-secondary);">Try adjusting your filters or search terms</p>
        </div>
    `;
    updateResultsCount();
}

function updatePagination() {
    const totalPages = Math.ceil(filteredJobs.length / jobsPerPage);
    
    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage >= totalPages;
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
}

function updateResultsCount() {
    const total = filteredJobs.length;
    resultsCount.textContent = `${total} job${total !== 1 ? 's' : ''} found`;
}

function changePage(direction) {
    currentPage += direction;
    displayJobs();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Favorites Functions
function toggleFavorite(job) {
    const index = favorites.findIndex(fav => fav.id === job.id);
    
    if (index > -1) {
        favorites.splice(index, 1);
        showToast('Removed from favorites');
    } else {
        favorites.push(job);
        showToast('Added to favorites');
    }
    
    localStorage.setItem('favorites', JSON.stringify(favorites));
    updateFavoritesCount();
    displayJobs();
}

function updateFavoritesCount() {
    favCount.textContent = favorites.length;
}

function showFavorites() {
    const favoritesGrid = document.getElementById('favoritesGrid');
    
    if (favorites.length === 0) {
        favoritesGrid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px;">
                <h3 style="font-size: 24px; margin-bottom: 12px;">No saved jobs</h3>
                <p style="color: var(--text-secondary);">Start bookmarking jobs to see them here</p>
            </div>
        `;
    } else {
        favoritesGrid.innerHTML = favorites.map(job => createJobCard(job)).join('');
        
        // Attach event listeners
        favoritesGrid.querySelectorAll('.job-card').forEach(card => {
            const jobId = card.dataset.jobId;
            const job = favorites.find(j => j.id.toString() === jobId);
            
            card.querySelector('.view-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                showJobDetails(job);
            });
            
            card.querySelector('.bookmark-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFavorite(job);
                showFavorites();
            });
        });
    }
    
    favoritesModal.classList.add('show');
}

// Utility Functions
function showLoading(show) {
    loadingSkeletons.style.display = show ? 'grid' : 'none';
    jobsGrid.style.display = show ? 'none' : 'grid';
}

function closeModals() {
    jobModal.classList.remove('show');
    favoritesModal.classList.remove('show');
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    themeToggle.textContent = newTheme === 'dark' ? '☀️' : '🌙';
    localStorage.setItem('theme', newTheme);
}

function showToast(message, type = 'success') {
    toast.textContent = message;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function stripHtml(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
}

function saveLastSearch() {
    const searchData = {
        search: searchInput.value,
        location: locationInput.value
    };
    localStorage.setItem('lastSearch', JSON.stringify(searchData));
}

function loadLastSearch() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
        themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
    }
    
    const lastSearch = localStorage.getItem('lastSearch');
    if (lastSearch) {
        const { search, location } = JSON.parse(lastSearch);
        searchInput.value = search || '';
        locationInput.value = location || '';
    }
}
