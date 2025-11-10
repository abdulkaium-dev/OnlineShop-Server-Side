
const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const Stripe = require('stripe');
const admin = require('firebase-admin');
const serviceAccount = require('./firebase-admin-key.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
const app = express();
const PORT = process.env.PORT || 5000;
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Middleware
// ✅ Auth Middleware (Firebase JWT Verify)
const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized: Token Missing" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = await admin.auth().verifyIdToken(token);  // Verify token
    req.user = decoded;
    next();  // Proceed to the route handler
  } catch (err) {
    console.error("JWT Verify Error:", err);
    res.status(403).json({ message: "Invalid or expired token" });
  }
};




app.use(cors());
app.use(express.json());

// MongoDB Setup
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.7ky75a3.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function startServer() {
  try {
    // await client.connect();
    console.log('✅ Connected to MongoDB');

    const db = client.db('onlineShopDB');

    // Collections
    const usersCollection = db.collection('users');
    const paymentsCollection = db.collection('payments');
    const productsCollection = db.collection('products');
    const upcomingProductsCollection = db.collection('upcomingProducts');
    const productRequestsCollection = db.collection('productRequests');
    const reviewsCollection = db.collection('reviews');

    // Health check
     app.get("/", (req, res) => {
      res.send("✅ Onlineshop is running");
    });
   
   
   
const fetchProduct = async () => {
  setLoading(true);
  const token = localStorage.getItem("auth_token");

  if (!token) {
    Swal.fire("Error", "No authorization token found. Please log in again.", "error");
    setLoading(false);
    return;
  }

  try {
    const { data } = await axiosInstance.get(`/products/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`, // Add token to request header
      },
    });
    setProduct(data);
    setLikeCount(data.likes || 0);
    setLiked(user?.email && data.likedBy?.includes(user.email));
  } catch (error) {
    Swal.fire("Error", "Failed to fetch Product details.", "error");
  } finally {
    setLoading(false);
  }
};


    // Get Product details
    app.get("/products/:id", async (req, res) => {
      try {
        const { id } = req.params;
        if (!ObjectId.isValid(id)) return res.status(400).json({ message: "Invalid ID" });

        const Product = await productsCollection.findOne({ _id: new ObjectId(id) });
        if (!Product) return res.status(404).json({ message: "Product not found" });

        res.json(Product);
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
      }
    });
 

    // Get reviews for a Product
    app.get("/reviews/:ProductId", async (req, res) => {
      const { ProductId } = req.params;

      if (!ObjectId.isValid(ProductId)) {
        return res.status(400).json({ message: "Invalid Product ID" });
      }

      try {
        const reviews = await reviewsCollection
          .find({ ProductId: new ObjectId(ProductId) })
          .sort({ createdAt: -1 })
          .toArray();

        res.json(reviews);
      } catch (error) {
        console.error("Error fetching reviews:", error);
        res.status(500).json({ message: "Failed to fetch reviews" });
      }
    });

    // --- User Routes ---

    // Get user info by email
// Get user by email
app.get('/users/:email', async (req, res) => {
  const { email } = req.params;

  // Validate email
  if (!email) {
    return res.status(400).json({ message: 'Email parameter is required' });
  }

  try {
    // Fetch user and exclude sensitive fields like password
    const user = await usersCollection.findOne(
      { email },
      { projection: { password: 0 } } 
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Return user data
    res.status(200).json(user);
  } catch (err) {
    console.error('Error fetching user:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});


// Dashboard stats route
app.get("/dashboard/overview-stats", authMiddleware, async (req, res) => {
  try {
    const totalUsers = await usersCollection.countDocuments();
    const totalProducts = await productsCollection.countDocuments();
    const totalRequests = await productRequestsCollection.countDocuments();
    const totalReviews = await reviewsCollection.countDocuments();

    const ProductLikes = await productsCollection
      .find({}, { projection: { title: 1, likes: 1 } })
      .sort({ likes: -1 })
      .limit(5)
      .toArray();

    res.json({ totalUsers, totalProducts, totalRequests, totalReviews, ProductLikes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server Error" });
  }
});






    // ✅ PATCH: Update user badge manually (admin or system can use this)
app.patch('/users/:email/badge', async (req, res) => {
  const email = req.params.email;
  const { badge } = req.body;

  const allowedBadges = ['Bronze', 'Silver', 'Gold', 'Platinum'];
  if (!badge || !allowedBadges.includes(badge)) {
    return res.status(400).json({ message: 'Invalid or missing badge value' });
  }

  try {
    const user = await usersCollection.findOne({ email });
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Optional: Only allow admin to change badges
    if (user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden: Admin access required to update badge' });
    }

    const result = await usersCollection.updateOne(
      { email },
      { $set: { badge } }
    );

    res.json({ success: true, message: `Badge updated to ${badge}` });
  } catch (err) {
    console.error('Error updating badge:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


        // Upsert user on login/register
 // POST /users/upsert
app.post("/users/upsert", async (req, res) => {
  const { email, displayName, photoURL } = req.body;
  if (!email) return res.status(400).json({ message: "Email is required" });

  const update = {
    $setOnInsert: { badge: "Bronze", role: "user" },
    $set: { displayName, photoURL },
  };

  await usersCollection.updateOne({ email }, update, { upsert: true });
  res.json({ success: true });
});



// GET /users?search=&page=1&limit=10
app.get('/users', async (req, res) => {
  try {
    const { search = '', page = '1', limit = '10' } = req.query;

    const pageNumber = Math.max(parseInt(page, 10), 1);
    const limitNumber = Math.min(Math.max(parseInt(limit, 10), 1), 50);
    const skip = (pageNumber - 1) * limitNumber;

    const query = {};
    if (search) {
      const regex = new RegExp(search, 'i');
      query.$or = [{ username: regex }, { email: regex }];
    }

    const totalCount = await usersCollection.countDocuments(query);
    const users = await usersCollection
      .find(query)
      .skip(skip)
      .limit(limitNumber)
      .toArray();

    res.json({
      totalCount,
      totalPages: Math.ceil(totalCount / limitNumber),
      currentPage: pageNumber,
      users,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PATCH /users/:id/make-admin - Promote user to admin by ID
app.patch('/users/:id/make-admin',async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const result = await usersCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { role: 'admin' } }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({ message: 'User not found or already admin' });
    }

    res.json({ success: true, message: 'User promoted to admin' });
  } catch (err) {
    console.error('Error making user admin:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



       // My Profile route (limited info)
    app.get('/my-profile/:email', async (req, res) => {
      try {
        const user = await usersCollection.findOne(
          { email: req.params.email },
          { projection: { displayName: 1, photoURL: 1, email: 1, badge: 1 } }
        );
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json({
          name: user.displayName || '',
          image: user.photoURL || '',
          email: user.email,
          badge: user.badge || 'Bronze',
        });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
      }
    });

    // --- products Routes ---

    // Get products with search, filter, pagination
app.get('/products', async (req, res) => {
  try {
    const { 
      search = '', 
      category, 
      minPrice, 
      maxPrice, 
      page = 1, 
      limit = 6, 
      sortByPrice 
    } = req.query;

    const query = {};

    // Search filter
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
      ];
    }

    // Category filter
    if (category && category !== 'All') query.category = category;

    // Price filter
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = parseFloat(minPrice);
      if (maxPrice) query.price.$lte = parseFloat(maxPrice);
    }

    // Pagination
    const pageNumber = Math.max(parseInt(page, 10), 1);
    const limitNumber = Math.min(Math.max(parseInt(limit, 10), 1), 50);
    const skip = (pageNumber - 1) * limitNumber;

    // Sorting
    let sort = {};
    if (sortByPrice === 'asc') sort = { price: 1 };
    else if (sortByPrice === 'desc') sort = { price: -1 };

    // Get total count for pagination
    const total = await productsCollection.countDocuments(query);

    // Fetch products
    const products = await productsCollection
      .find(query)
      .sort(sort)
      .skip(skip)
      .limit(limitNumber)
      .toArray();

    res.json({ total, page: pageNumber, products });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});



        // Get Product by ID
//    app.get("/products/:id",async (req, res) => {
//   const { id } = req.params;
//   if (!ObjectId.isValid(id)) return res.status(400).json({ message: "Invalid ID" });

//   const Product = await productsCollection.findOne({ _id: new ObjectId(id) });
//   if (!Product) return res.status(404).json({ message: "Product not found" });

//   res.json(Product);
// });

// Firebase Authentication - Generate token on successful login/register
app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await admin.auth().getUserByEmail(email);
    const token = await admin.auth().createCustomToken(user.uid);  // Create JWT token
    res.json({ token });
  } catch (err) {
    res.status(500).json({ message: "Error generating token" });
  }
});

    // ✅ Add a new products (Admin only)
app.post('/products', async (req, res) => {
  try {
    const {
      title,
      category,
      image,
      ingredients,
      description,
      price,
      postTime,
      distributorName,
      addedByEmail
    } = req.body;

    // Check required fields
    if (
      !title || !category || !image || !ingredients || !description ||
      !price || !postTime || !distributorName || !addedByEmail
    ) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Fetch user from DB
    const user = await usersCollection.findOne({ email: addedByEmail });

    // If user not found, reject
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Optional admin check (for production)
    const isAdmin = user.role === 'admin';
    // TEMPORARY: allow adding product even if not admin for testing
    // Comment out the next line in production if you want only admins
    // if (!isAdmin) return res.status(403).json({ message: 'Only admins can add products' });

    const newProduct = {
      title,
      category,
      image,
      ingredients,
      description,
      price: parseFloat(price),
      postTime,
      distributorName,
      addedByEmail,
      likes: 0,
      reviewCount: 0,
      rating: 0,
      likedBy: [], // track like per user
      createdAt: new Date()
    };

    const result = await productsCollection.insertOne(newProduct);
    res.json({ success: true, insertedId: result.insertedId });
  } catch (err) {
    console.error('Error adding Product:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



// GET /all-products?sortBy=likes|reviewCount|rating&order=asc|desc&page=1&limit=10
// Pagination, sorting, and filtering for products list
app.get('/all-products', async (req, res) => {
  try {
    const {
      sortBy = 'likes',
      order = 'desc',
      page = '1',
      limit = '10',
    } = req.query;

    const pageNumber = Math.max(parseInt(page, 10), 1);
    const limitNumber = Math.min(Math.max(parseInt(limit, 10), 1), 50); // limit max 50 for safety
    const skip = (pageNumber - 1) * limitNumber;

    // Allowed sorting fields for safety
    const allowedSortFields = ['likes', 'reviewCount', 'rating'];
    if (!allowedSortFields.includes(sortBy)) {
      return res.status(400).json({ message: 'Invalid sort field' });
    }

    const sortOrder = order === 'asc' ? 1 : -1;
    const sortCriteria = { [sortBy]: sortOrder };

    // Count total documents (without filters)
    const total = await productsCollection.countDocuments();

    // Fetch paginated & sorted products
    const products = await productsCollection
      .find({})
      .sort(sortCriteria)
      .skip(skip)
      .limit(limitNumber)
      .project({
        title: 1,
        likes: 1,
        reviewCount: 1,
        rating: 1,
        distributorName: 1,
      })
      .toArray();

    res.json({
      total,
      page: pageNumber,
      limit: limitNumber,
      products,
    });
  } catch (err) {
    console.error('Error fetching all products:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



// Helper function to check if the user is admin
const verifyAdmin = async (email) => {
  try {
    const user = await usersCollection.findOne({ email });
    return user?.role === 'admin';
  } catch (error) {
    console.error('Error verifying admin:', error);
    return false;
  }
};
// Update Product route (admin only)
app.put('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      category,
      image,
      ingredients,
      description,
      price,
      postTime,
      distributorName,
      addedByEmail,
    } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Product ID' });
    }

    // Check if user is admin
    if (!addedByEmail || !(await verifyAdmin(addedByEmail))) {
      return res.status(403).json({ message: 'Only admins can update products' });
    }

    if (
      !title ||
      !category ||
      !image ||
      !ingredients ||
      !description ||
      !price ||
      !postTime ||
      !distributorName
    ) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const updateDoc = {
      $set: {
        title,
        category,
        image,
        ingredients,
        description,
        price: parseFloat(price),
        postTime,
        distributorName,
      },
    };

    const result = await productsCollection.updateOne(
      { _id: new ObjectId(id) },
      updateDoc
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ success: true, message: 'Product updated successfully' });
  } catch (err) {
    console.error('Error updating Product:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


// DELETE Product (Only for Admins)
app.delete('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const adminEmail = req.headers['x-admin-email'];

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Product ID' });
    }

    if (!adminEmail || !(await verifyAdmin(adminEmail))) {
      return res.status(403).json({ message: 'Only admins can delete products' });
    }

    const result = await productsCollection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (err) {
    console.error('Error deleting Product:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// serve products route for admins
app.get('/serve-products', async (req, res) => {
  try {
    const { search = '', page = '1', limit = '10' } = req.query;
    const pageNumber = parseInt(page, 10);
    const limitNumber = parseInt(limit, 10);
    const skip = (pageNumber - 1) * limitNumber;

    const searchQuery = search
      ? {
          $or: [
            { userName: { $regex: search, $options: 'i' } },
            { userEmail: { $regex: search, $options: 'i' } },
          ],
        }
      : {};

    // Aggregate with Product details lookup
    const pipeline = [
      { $match: searchQuery },
      {
        $lookup: {
          from: 'products',
          let: { prodId: '$productId' },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', { $toObjectId: '$$prodId' }] } } },
            { $project: { title: 1 } },
          ],
          as: 'productDetails',
        },
      },
      { $unwind: { path: '$productDetails', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          userName: 1,
          userEmail: 1,
          status: 1,
          productTitle: '$productDetails.title',
        },
      },
      { $skip: skip },
      { $limit: limitNumber },
    ];

    const requests = await productRequestsCollection.aggregate(pipeline).toArray();

    const total = await productRequestsCollection.countDocuments(searchQuery);

    res.json({ total, page: pageNumber, limit: limitNumber, requests });
  } catch (err) {
    console.error('Error fetching serve product:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


// PUT /serve-products/:requestId/serve
app.get('/serve-products', async (req, res) => {
  try {
    const { search = '', page = '1', limit = '10' } = req.query;
    const pageNumber = parseInt(page, 10);
    const limitNumber = parseInt(limit, 10);
    const skip = (pageNumber - 1) * limitNumber;

    // Build search query for userName or userEmail (case-insensitive)
    const query = {};
    if (search) {
      const regex = new RegExp(search, 'i');
      query.$or = [{ userName: regex }, { userEmail: regex }];
    }

    // Count total matching documents
    const total = await productRequestsCollection.countDocuments(query);

    // Get paginated Product requests sorted by newest first
    const requests = await productRequestsCollection
      .find(query)
      .sort({ _id: -1 }) // newest first
      .skip(skip)
      .limit(limitNumber)
      .toArray();

    res.json({ requests, total });
  } catch (error) {
    console.error('GET /serve-products error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});


app.put('/serve-products/:requestId/serve', async (req, res) => {
  try {
    const { requestId } = req.params;

    if (!ObjectId.isValid(requestId)) {
      return res.status(400).json({ message: 'Invalid request ID' });
    }

    const result = await productRequestsCollection.updateOne(
      { _id: new ObjectId(requestId) },
      { $set: { status: 'delivered' } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: 'Product request not found' });
    }

    res.json({ success: true, message: 'Product request marked as delivered' });
  } catch (err) {
    console.error('Error updating Product request status:', err);
    res.status(500).json({ message: 'Server error' });
  }
});





   // ✅ Admin check route
    app.get('/api/users/admin/:email', async (req, res) => {
      try {
        const email = req.params.email;
        const user = await usersCollection.findOne({ email });
        res.send({ isAdmin: user?.role === 'admin' });
      } catch (err) {
        console.error('Failed to check admin status:', err);
        res.status(500).json({ message: 'Server error' });
      }
    });

    // Get Admin Profile (by email)
app.get('/admin/profile/:email', async (req, res) => {
  try {
    const { email } = req.params;

    // Find admin user by email and confirm role is admin
    const adminUser = await usersCollection.findOne({ email, role: 'admin' });
    if (!adminUser) {
      return res.status(404).json({ message: 'Admin user not found' });
    }

    // Count products added by this admin (assuming products have addedByEmail field)
    const productsAddedCount = await productsCollection.countDocuments({ addedByEmail: email });

    res.json({
      name: adminUser.displayName || '',
      image: adminUser.photoURL || '',
      email: adminUser.email,
      productsAddedCount,
    });
  } catch (err) {
    console.error('Error fetching admin profile:', err);
    res.status(500).json({ message: 'Server error' });
  }
});





    // Like a products (only once per user)
    app.patch('/products/:id/like', async (req, res) => {
      try {
        const { id } = req.params;
        const { userEmail } = req.body;

        if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid ID' });
        if (!userEmail) return res.status(400).json({ message: 'User email required' });

        const Product = await productsCollection.findOne({ _id: new ObjectId(id) });
        if (!Product) return res.status(404).json({ message: 'Product not found' });

        if (Product.likedBy?.includes(userEmail)) {
          return res.status(400).json({ message: 'Already liked' });
        }

        await productsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $inc: { likes: 1 }, $addToSet: { likedBy: userEmail } }
        );

        res.json({ success: true });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
      }
    });

    // --- Product Requests Routes ---
// ✅ POST: Create a new products request
app.post('/product-requests', async (req, res) => {
  try {
    const { productId, userEmail, userName } = req.body;

    if (!productId || !userEmail || !userName) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Directly insert the request without any condition
    const result = await productRequestsCollection.insertOne({
      productId: new ObjectId(productId),
      userEmail,
      userName,
      status: 'pending',
      requestedAt: new Date(),
    });

    res.json({ success: true, insertedId: result.insertedId });
  } catch (err) {
    console.error('Error creating product request:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



// ✅ Get all requested products for a user with Product details
// Assuming Express and MongoDB setup and authMiddleware is ready
app.get('/requested-products/:userEmail', async (req, res) => {
  try {
    const { userEmail } = req.params;
    const { page = '1', limit = '10' } = req.query;

    const pageNumber = Math.max(parseInt(page, 10), 1);
    const limitNumber = Math.min(Math.max(parseInt(limit, 10), 1), 50);
    const skip = (pageNumber - 1) * limitNumber;

    const totalCount = await productRequestsCollection.countDocuments({ userEmail });

    const requests = await productRequestsCollection.aggregate([
      { $match: { userEmail } },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'productDetails',
        },
      },
      { $unwind: '$productDetails' },
      {
        $project: {
          _id: 1,
          productTitle: '$productDetails.title',
          likes: '$productDetails.likes',
          reviewCount: '$productDetails.reviewCount',
          status: 1,
          requestedAt: 1,
        },
      },
      { $sort: { requestedAt: -1 } },
      { $skip: skip },
      { $limit: limitNumber },
    ]).toArray();

    res.json({
      requests,
      totalCount,
      totalPages: Math.ceil(totalCount / limitNumber),
      currentPage: pageNumber,
    });
  } catch (err) {
    console.error('Error fetching requested products:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ Delete (cancel) a product request
app.delete('/Product-requests/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid request ID' });
    }

    const result = await productRequestsCollection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Product request not found' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting Product request:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



    // --- Reviews Routes ---

    // Post a review
    app.post('/reviews', async (req, res) => {
  try {
    const { ProductId, userEmail, userName, comment } = req.body;
    if (!ProductId || !userEmail || !userName || !comment)
      return res.status(400).json({ message: 'Missing fields' });

    await reviewsCollection.insertOne({
      ProductId: new ObjectId(ProductId),
      userEmail,
      userName,
      comment,
      createdAt: new Date(),
    });

    await productsCollection.updateOne(
      { _id: new ObjectId(ProductId) },
      { $inc: { reviewCount: 1 } }
    );

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// get all reviews with products details

app.get('/all-reviews', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const totalReviews = await reviewsCollection.countDocuments();

    const reviews = await reviewsCollection
      .find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    // Populate product info
    const reviewsWithProduct = await Promise.all(
      reviews.map(async (review) => {
        const product = await productsCollection.findOne({ _id: review.ProductId });
        return {
          _id: review._id,
          productId: review.ProductId,
          productTitle: product?.title || "Unknown",
          productLikes: product?.likes || 0,
          comment: review.comment,
          productReviewCount: product?.reviewCount || 0,
          createdAt: review.createdAt,
        };
      })
    );

    res.json({
      reviews: reviewsWithProduct,
      currentPage: page,
      totalPages: Math.ceil(totalReviews / limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});




    // Get reviews for a Product
  // Example server-side route in Express
app.get("/reviews/:ProductId", async (req, res) => {
  const { ProductId } = req.params;

  if (!ObjectId.isValid(ProductId)) {
    return res.status(400).json({ message: "Invalid Product ID" });
  }

  try {
    const reviews = await reviewsCollection
      .find({ ProductId: new ObjectId(ProductId) })
      .sort({ createdAt: -1 })
      .toArray();

    res.json(reviews);
  } catch (error) {
    console.error("Error fetching reviews:", error);
    res.status(500).json({ message: "Failed to fetch reviews" });
  }
});

    // Get reviews by user (with Product info and ProductId)
app.get("/my-reviews/:userEmail", async (req, res) => {
  try {
    const { userEmail } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const totalReviews = await reviewsCollection.countDocuments({ userEmail });

    const reviews = await reviewsCollection
      .find({ userEmail })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    // Populate product title and likes for each review
    const reviewsWithProduct = await Promise.all(
      reviews.map(async (review) => {
        const product = await productsCollection.findOne({ _id: review.ProductId });
        return {
          _id: review._id,
          productId: review.ProductId,
          productTitle: product?.title || "Unknown",
          likes: product?.likes || 0,
          comment: review.comment,
          createdAt: review.createdAt,
        };
      })
    );

    res.json({
      reviews: reviewsWithProduct,
      currentPage: page,
      totalPages: Math.ceil(totalReviews / limit),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

    // Delete a review by ID (with decrement reviewCount)
    app.delete('/reviews/:id', async (req, res) => {
      try {
        const { id } = req.params;
        if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid ID' });

        const review = await reviewsCollection.findOne({ _id: new ObjectId(id) });
        if (!review) return res.status(404).json({ message: 'Review not found' });

        const result = await reviewsCollection.deleteOne({ _id: new ObjectId(id) });
        if (!result.deletedCount) return res.status(404).json({ message: 'Review not found' });

        await productsCollection.updateOne(
          { _id: review.ProductId },
          { $inc: { reviewCount: -1 } }
        );

        res.json({ success: true });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
      }
    });
    

    // --- Edit Review Routes ---

    // Get review by ID (for Edit page)
    app.get('/reviews/:id', async (req, res) => {
      try {
        const { id } = req.params;
        if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid ID' });

        const review = await reviewsCollection.findOne({ _id: new ObjectId(id) });
        if (!review) return res.status(404).json({ message: 'Review not found' });

        res.json(review);
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
      }
    });

    // Update a review by ID (Edit review)
    app.put('/reviews/:id', async (req, res) => {
      try {
        const { id } = req.params;
        const { comment } = req.body;

        if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid review ID' });
        if (!comment || comment.trim() === '') return res.status(400).json({ message: 'Comment cannot be empty' });

        const review = await reviewsCollection.findOne({ _id: new ObjectId(id) });
        if (!review) return res.status(404).json({ message: 'Review not found' });

        const updateResult = await reviewsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: { comment: comment.trim() } }
        );

        if (updateResult.modifiedCount === 0) {
          return res.status(400).json({ message: 'No changes made to the review' });
        }

        res.json({ success: true, message: 'Review updated successfully' });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
      }
    });

    // --- Upcoming products Routes ---

// GET all upcoming products (sorted by publishDate asc)
app.get('/upcoming-products', async (req, res) => {
  try {
    const products = await upcomingProductsCollection
      .find()
      .sort({ publishDate: 1 }) // Or use { likes: -1 } for likes sorting
      .toArray();
    res.json(products);
  } catch (err) {
    console.error('GET /upcoming-products error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ==============================
// PATCH: Like a products (premium only)
// ==============================
app.patch('/upcoming-products/:id/like', async (req, res) => {
  try {
    const { id } = req.params;
    const { userEmail } = req.body;

    if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid ID' });
    if (!userEmail) return res.status(400).json({ message: 'User email required' });

    const user = await usersCollection.findOne({ email: userEmail });
    const premiumBadges = ['Silver', 'Gold', 'Platinum'];

    if (!user || !premiumBadges.includes(user.badge)) {
      return res.status(403).json({ message: 'Only premium users can like products' });
    }

    const Product = await upcomingProductsCollection.findOne({ _id: new ObjectId(id) });
    if (!Product) return res.status(404).json({ message: 'Product not found' });

    if (Product.likedBy?.includes(userEmail)) {
      return res.status(400).json({ message: 'Already liked' });
    }

    await upcomingProductsCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $inc: { likes: 1 },
        $addToSet: { likedBy: userEmail },
      }
    );

    res.json({ success: true });
  } catch (err) {
    console.error('PATCH /upcoming-products/:id/like error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST: Add new upcoming Product
// ==============================
app.post('/upcoming-products', async (req, res) => {
  try {
    const {
      title,
      category,
      image,
      ingredients,
      description,
      price,
      publishDate,
      distributorName,
    } = req.body;

    if (!title || !category || !image || !ingredients || !description || !price || !publishDate || !distributorName) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const newProduct = {
      title,
      category,
      image,
      ingredients,
      description,
      price: parseFloat(price),
      publishDate: new Date(publishDate),
      distributorName,
      likes: 0,
      likedBy: [],
      createdAt: new Date(),
    };

    const result = await upcomingProductsCollection.insertOne(newProduct);
    res.json({ success: true, insertedId: result.insertedId });
  } catch (err) {
    console.error('POST /upcoming-products error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


// // POST: Publish upcoming Product (move to main productsCollection)
// ==============================
app.post('/upcoming-products/publish', async (req, res) => {
  try {
    const { productId, addedByEmail } = req.body;
    if (!productId) return res.status(400).json({ success: false, message: 'Product ID is required' });

    // Find the upcoming product
    const upcomingProduct = await upcomingProductsCollection.findOne({ _id: new ObjectId(productId) });
    if (!upcomingProduct) return res.status(404).json({ success: false, message: 'Product not found' });

    // Check likes threshold before publishing (optional)
    if ((upcomingProduct.likes || 0) < 10) {
      return res.status(400).json({ success: false, message: 'Product must have at least 10 likes to publish' });
    }

    // Insert into main products collection
    const { title, category, image, ingredients, description, price, publishDate, distributorName } = upcomingProduct;
    await productsCollection.insertOne({
      title,
      category,
      image,
      ingredients,
      description,
      price,
      publishDate: new Date(publishDate),
      distributorName,
      addedByEmail,
      createdAt: new Date(),
    });

    // Optionally remove from upcoming products
    await upcomingProductsCollection.deleteOne({ _id: new ObjectId(productId) });

    res.json({ success: true, message: 'Product published successfully' });
  } catch (err) {
    console.error('Error publishing product:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});



    // --- Stripe Payment Routes ---

// Create Stripe payment intent
    app.post('/create-payment-intent', async (req, res) => {
      try {
        const { amount, packageName, userEmail } = req.body;
        if (!amount || !packageName || !userEmail)
          return res.status(400).json({ message: 'Missing fields' });

        const paymentIntent = await stripe.paymentIntents.create({
          amount: Math.round(amount),
          currency: 'usd',
          metadata: { packageName, userEmail },
        });

        res.json({ clientSecret: paymentIntent.client_secret });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Stripe error' });
      }
    });

 // Save payment info & update user badge
    app.post('/payments/save', async (req, res) => {
      try {
        const { userEmail, packageName, paymentIntentId, amount, status, purchasedAt } = req.body;
        if (
          !userEmail ||
          !packageName ||
          !paymentIntentId ||
          !amount ||
          !status ||
          !purchasedAt
        ) {
          return res.status(400).json({ error: 'Missing payment info' });
        }

        await paymentsCollection.insertOne({
          userEmail,
          packageName,
          paymentIntentId,
          amount,
          status,
          purchasedAt: new Date(purchasedAt),
        });

        // Capitalize badge name and update user
        const badge = packageName.charAt(0).toUpperCase() + packageName.slice(1);
        await usersCollection.updateOne({ email: userEmail }, { $set: { badge } });

        res.json({ success: true, badge });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
      }
    });

// --- NEW: Get payment history for a user ---
    app.get('/payments/:userEmail', async (req, res) => {
      try {
        const { userEmail } = req.params;
        if (!userEmail) return res.status(400).json({ message: 'User email required' });

        const payments = await paymentsCollection
          .find({ userEmail })
          .sort({ purchasedAt: -1 })
          .toArray();

        if (!payments.length) {
          return res.json({ message: 'No payment history found', payments: [] });
        }

        res.json({ payments });
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
      }
    });

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('❌ MongoDB connection error:', err);
  }
}

startServer();
