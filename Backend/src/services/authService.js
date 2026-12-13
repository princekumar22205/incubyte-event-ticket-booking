const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../middleware/auth');

const ALLOWED_ROLES = ['user', 'admin'];

const createAuthError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const registerUser = async ({ name, email, password, role }) => {
  if (!name || !String(name).trim() || !email || !String(email).trim() || !password) {
    throw createAuthError('Name, email, and password are required', 400);
  }

  const resolvedRole = role === undefined ? 'user' : String(role).trim().toLowerCase();
  if (!ALLOWED_ROLES.includes(resolvedRole)) {
    throw createAuthError('Role must be either user or admin', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw createAuthError('User with this email already exists', 409);
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password,
    role: resolvedRole,
  });

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
};

const loginUser = async ({ email, password }) => {
  if (!email || !password) {
    throw createAuthError('Email and password are required', 400);
  }

  const user = await User.findOne({ email: String(email).trim().toLowerCase() });
  if (!user) {
    throw createAuthError('Invalid email or password', 401);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw createAuthError('Invalid email or password', 401);
  }

  const token = jwt.sign({ id: user._id, role: user.role }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });

  return {
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

module.exports = { registerUser, loginUser };
