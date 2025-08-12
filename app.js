// --- Firebase ---
import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js';
import {
  getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js';
import {
  getFirestore, collection, addDoc, onSnapshot, deleteDoc, doc, updateDoc, getDocs, query, where
} from 'https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js';
// === NEW ===
import {
  getStorage, ref, uploadBytes, getDownloadURL
} from 'https://www.gstatic.com/firebasejs/9.22.2/firebase-storage.js';

import Swal from 'https://cdn.jsdelivr.net/npm/sweetalert2@11/+esm';

// Config
const firebaseConfig = {
  apiKey: "AIzaSyARQNRZuL4egszNTmg4SvO93Twpsdt3Ryg",
  authDomain: "ecommerce-8b60b.firebaseapp.com",
  projectId: "ecommerce-8b60b",
  storageBucket: "ecommerce-8b60b.appspot.com", // fixed storage bucket URL
  messagingSenderId: "1020369466900",
  appId: "1:1020369466900:web:9f90f7df5de7c08adcd901"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
// === NEW ===
const storage = getStorage(app);

// Helpers
const $ = id => document.getElementById(id);
const page = document.body.id;
const ADMIN_UID = 'ToXa4IynRQg6NMDXi0C1sCbL8Ok1';
let currentUser = null;

// Update cart badge from Firestore
async function updateCartBadge() {
  if (!currentUser) {
    $('cart-count') && ($('cart-count').textContent = 0);
    return;
  }
  const cartSnap = await getDocs(collection(db, "carts", currentUser.uid, "items"));
  $('cart-count') && ($('cart-count').textContent = cartSnap.size);
}

// Listen auth changes
onAuthStateChanged(auth, (user) => {
  currentUser = user || null;
  updateCartBadge();
});

// Login
$('login-btn')?.addEventListener('click', async () => {
  const email = $('login-email').value.trim();
  const password = $('login-password').value.trim();
  if (!email || !password) return Swal.fire('Error', 'Enter email & password', 'error');

  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    Swal.fire('Welcome', 'Login successful', 'success').then(() => {
      if (user.uid === ADMIN_UID) {
        window.location.href = 'dashboard.html';
      } else {
        window.location.href = 'index.html';
      }
    });
  } catch (err) {
    Swal.fire('Error', err.message, 'error');
  }
});

// Signup
$('signup-btn')?.addEventListener('click', async () => {
  const email = $('signup-email').value.trim();
  const password = $('signup-password').value.trim();
  if (!email || !password) return Swal.fire('Error', 'Enter email & password', 'error');

  try {
    await createUserWithEmailAndPassword(auth, email, password);
    Swal.fire('Success', 'Account created', 'success').then(() => {
      window.location.href = 'login.html';
    });
  } catch (err) {
    Swal.fire('Error', err.message, 'error');
  }
});

// Logout
$('logout-btn')?.addEventListener('click', async () => {
  await signOut(auth);
  Swal.fire('Logged out', 'See you soon', 'info').then(() => {
    window.location.href = 'login.html';
  });
});

// Index Page
if (page === 'page-index') {
  const productsEl = $('products');
  const productsRef = collection(db, 'products');

  onSnapshot(productsRef, snap => {
    productsEl.innerHTML = '';
    snap.forEach(docSnap => {
      const p = { id: docSnap.id, ...docSnap.data() };
      productsEl.innerHTML += `
        <div class="col-md-4">
          <div class="card mb-3">
            <img src="${p.image || 'https://via.placeholder.com/300'}" class="card-img-top">
            <div class="card-body">
              <h5>${p.name}</h5>
              <p>${p.desc || ''}</p>
              ${currentUser ? `<button class="btn btn-dark add-to-cart" data-id="${p.id}">Add to Cart</button>` : ''}
            </div>
          </div>
        </div>
      `;
    });

    if (currentUser) {
      document.querySelectorAll('.add-to-cart').forEach(btn => {
        btn.onclick = async () => {
          const id = btn.dataset.id;
          await addDoc(collection(db, "carts", currentUser.uid, "items"), { productId: id, qty: 1 });
          Swal.fire('Added!', 'Product added to cart.', 'success');
          updateCartBadge();
        };
      });
    }
  });
}

// Admin Dashboard
if (page === 'page-dashboard') {
  const productsRef = collection(db, 'products');
  const tableBody = document.querySelector('#admin-table tbody');

  onSnapshot(productsRef, snap => {
    tableBody.innerHTML = '';
    snap.forEach(docSnap => {
      const p = { id: docSnap.id, ...docSnap.data() };
      tableBody.innerHTML += `
        <tr>
          <td>${p.name}</td>
          <td>${p.price || 0}</td>
          <td>
            <button class="btn btn-sm btn-warning edit" data-id="${p.id}">Edit</button>
            <button class="btn btn-sm btn-danger delete" data-id="${p.id}">Delete</button>
          </td>
        </tr>
      `;
    });

    document.querySelectorAll('.delete').forEach(btn => {
      btn.onclick = async () => {
        if (await Swal.fire({ title: 'Delete?', showCancelButton: true }).then(r => r.isConfirmed)) {
          await deleteDoc(doc(db, 'products', btn.dataset.id));
          Swal.fire('Deleted', 'Product removed', 'success');
        }
      };
    });

    document.querySelectorAll('.edit').forEach(btn => {
      btn.onclick = async () => {
        const prodId = btn.dataset.id;
        const prodSnap = snap.docs.find(d => d.id === prodId);
        const data = prodSnap.data();

        const { value: updated } = await Swal.fire({
          title: 'Edit Product',
          html: `
            <input id="prod-name" class="swal2-input" placeholder="Name" value="${data.name}">
            <input id="prod-price" type="number" class="swal2-input" placeholder="Price" value="${data.price || 0}">
            <input id="prod-image" class="swal2-input" placeholder="Image URL" value="${data.image || ''}">
            <input type="file" id="prod-file" class="swal2-file">
            <textarea id="prod-desc" class="swal2-input" placeholder="Description">${data.desc || ''}</textarea>
          `,
          focusConfirm: false,
          preConfirm: async () => {
            let imageUrl = document.getElementById('prod-image').value;
            const file = document.getElementById('prod-file').files[0];
            if (file) {
              const storageRef = ref(storage, `products/${Date.now()}-${file.name}`);
              await uploadBytes(storageRef, file);
              imageUrl = await getDownloadURL(storageRef);
            }
            return {
              name: document.getElementById('prod-name').value,
              price: parseFloat(document.getElementById('prod-price').value) || 0,
              image: imageUrl,
              desc: document.getElementById('prod-desc').value
            };
          }
        });

        if (updated) {
          await updateDoc(doc(db, 'products', prodId), updated);
          Swal.fire('Updated', 'Product updated successfully', 'success');
        }
      };
    });
  });

  $('save-prod')?.addEventListener('click', async () => {
    const name = $('prod-name').value.trim();
    const price = parseFloat($('prod-price').value) || 0;
    const imageInput = $('prod-image').value.trim();
    const file = $('prod-file')?.files?.[0];
    let imageUrl = imageInput;

    if (!name) return Swal.fire('Error', 'Product name is required', 'error');

    // === NEW === If file selected, upload to Storage
    if (file) {
      const storageRef = ref(storage, `products/${Date.now()}-${file.name}`);
      await uploadBytes(storageRef, file);
      imageUrl = await getDownloadURL(storageRef);
    }

    await addDoc(productsRef, { name, price, image: imageUrl, desc: $('prod-desc').value.trim() });
    Swal.fire('Added', 'Product added successfully', 'success');
    document.querySelector('#productModal .btn-close').click();
  });
}

// Cart Page
if (page === 'page-cart') {
  const cartEl = $('cart-items');

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      cartEl.innerHTML = '<p>Please log in to view your cart.</p>';
      return;
    }

    const q = collection(db, "carts", user.uid, "items");
    const snap = await getDocs(q);

    if (snap.empty) {
      cartEl.innerHTML = '<p>Your cart is empty.</p>';
      return;
    }

    cartEl.innerHTML = '';
    for (const docSnap of snap.docs) {
      const item = docSnap.data();
      const prodSnap = await getDocs(query(collection(db, 'products'), where('__name__', '==', item.productId)));
      const prod = prodSnap.docs[0]?.data() || {};
      cartEl.innerHTML += `
        <div class="d-flex justify-content-between border p-2 mb-2">
          <span>${prod.name || 'Unknown Product'} - $${prod.price || 0}</span>
          <span>Qty: ${item.qty}</span>
          <button class="btn btn-danger btn-sm remove" data-id="${docSnap.id}">Remove</button>
        </div>
      `;
    }

    document.querySelectorAll('.remove').forEach(btn => {
      btn.onclick = async () => {
        await deleteDoc(doc(db, "carts", user.uid, "items", btn.dataset.id));
        Swal.fire('Removed', 'Product removed from cart', 'success');
        location.reload();
      };
    });
  });
}

// Checkout Page
if (page === 'page-checkout') {
  const checkoutList = $('checkout-list');
  const checkoutTotal = $('checkout-total');

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      checkoutList.innerHTML = '<p>Please log in to checkout.</p>';
      return;
    }

    const q = collection(db, "carts", user.uid, "items");
    const snap = await getDocs(q);
    let total = 0;

    if (snap.empty) {
      checkoutList.innerHTML = '<p>Your cart is empty.</p>';
      return;
    }

    checkoutList.innerHTML = '';
    for (const docSnap of snap.docs) {
      const item = docSnap.data();
      const prodSnap = await getDocs(query(collection(db, 'products'), where('__name__', '==', item.productId)));
      const prod = prodSnap.docs[0]?.data() || {};
      const price = prod.price || 0;
      total += price * (item.qty || 1);

      checkoutList.innerHTML += `
        <div class="list-group-item d-flex justify-content-between">
          <span>${prod.name || 'Unknown Product'} (x${item.qty || 1})</span>
          <span>$${(price * (item.qty || 1)).toFixed(2)}</span>
        </div>
      `;
    }

    checkoutTotal.textContent = `$${total.toFixed(2)}`;

    $('place-order').onclick = async () => {
      const qSnap = await getDocs(collection(db, "carts", user.uid, "items"));
      for (const docSnap of qSnap.docs) {
        await deleteDoc(doc(db, "carts", user.uid, "items", docSnap.id));
      }
      Swal.fire('Order Placed!', 'Thank you for your purchase.', 'success').then(() => {
        window.location.href = 'index.html';
      });
    };
  });
}
