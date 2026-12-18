# Shishupal Meena Marketplace
 A mobile responsive sample of E-Commerce Website using HTML, CSS, JavaScript and API's

## Run locally

From this project folder, start a static server:

```powershell
npx serve -l 3000
```

Then open `http://localhost:3000`.

This project uses a local `products.json` catalog, so it does not depend on an external mock API.

## SQLite database

The application now stores users, sessions, seller products, and orders in
`shoplane.db`. Start the Node server:

```powershell
npm.cmd start
```

Then open `http://localhost:3000`.

## Product pictures

The SQLite `products` table stores each product's image path. The local banner
images in `img/` are included as default catalog pictures, and the API serves
them with the product data. Sellers can upload a PNG, JPEG, WebP, or GIF (up to
2 MB) or enter an external image URL from the seller dashboard. Uploaded images
are saved in `img/uploads/` and their paths are stored in SQLite.

## Local accounts

Open `http://localhost:3000/auth.html` to sign in or create an account.

- User: `user@shoplane.com` / `user123`
- Seller: `seller@shoplane.com` / `seller123`

User accounts can browse products and place orders. Seller accounts can add and remove
products and view orders containing their products. Accounts and products are stored
in the browser's local storage.
 
 
 
### Home page
![1](https://user-images.githubusercontent.com/17312616/65086776-b1beb080-d9d0-11e9-9983-143d61ed8fdc.png)



### Content Description page
![2](https://user-images.githubusercontent.com/17312616/65086777-b1beb080-d9d0-11e9-9e2b-af3b7210bdf3.png)



### Ordered List page
![3](https://user-images.githubusercontent.com/17312616/65086778-b2574700-d9d0-11e9-9377-8e4886f582a8.png)



### Order confirm page
![4](https://user-images.githubusercontent.com/17312616/65086779-b2efdd80-d9d0-11e9-95d5-4b1a48eafe04.png)
