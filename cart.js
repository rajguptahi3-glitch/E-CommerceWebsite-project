console.clear();

let itemForOrder = []

if(document.cookie.indexOf(',counter=')>=0)
{
    let counter = document.cookie.split(',')[1].split('=')[1]
    document.getElementById("badge").innerHTML = counter
}


let cartContainer = document.getElementById('cartContainer')

let boxContainerDiv = document.createElement('div')
boxContainerDiv.id = 'boxContainer'

// DYNAMIC CODE TO SHOW THE SELECTED ITEMS IN YOUR CART
function dynamicCartSection(ob,itemCounter)
{
    let boxDiv = document.createElement('div')
    boxDiv.id = 'box'
    boxContainerDiv.appendChild(boxDiv)

    let boxImg = document.createElement('img')
    boxImg.src = ob.preview
    boxDiv.appendChild(boxImg)

    let boxh3 = document.createElement('h3')
    let h3Text = document.createTextNode(ob.name + ' × ' + itemCounter)
    // let h3Text = document.createTextNode(ob.name)
    boxh3.appendChild(h3Text)
    boxDiv.appendChild(boxh3)

    let boxh4 = document.createElement('h4')
    let h4Text = document.createTextNode('Amount: Rs' + ob.price)
    boxh4.appendChild(h4Text)
    boxDiv.appendChild(boxh4)

    // console.log(boxContainerDiv);

    buttonLink.appendChild(buttonText)
    cartContainer.appendChild(boxContainerDiv)
    cartContainer.appendChild(totalContainerDiv)
    // let cartMain = document.createElement('div')
    // cartmain.id = 'cartMainContainer'
    // cartMain.appendChild(totalContainerDiv)

    return cartContainer
}

let totalContainerDiv = document.createElement('div')
totalContainerDiv.id = 'totalContainer'

let totalDiv = document.createElement('div')
totalDiv.id = 'total'
totalContainerDiv.appendChild(totalDiv)

let totalh2 = document.createElement('h2')
let h2Text = document.createTextNode('Total Amount')
totalh2.appendChild(h2Text)
totalDiv.appendChild(totalh2)

// TO UPDATE THE TOTAL AMOUNT
function amountUpdate(amount)
{
    let totalh4 = document.createElement('h4')
    // let totalh4Text = document.createTextNode(amount)
    let totalh4Text = document.createTextNode('Amount: Rs ' + amount)
    totalh4Text.id = 'toth4'
    totalh4.appendChild(totalh4Text)
    totalDiv.appendChild(totalh4)
    totalDiv.appendChild(buttonDiv)
    console.log(totalh4);
}


let buttonDiv = document.createElement('div')
buttonDiv.id = 'button'
totalDiv.appendChild(buttonDiv)

let buttonTag = document.createElement('button')
buttonDiv.appendChild(buttonTag)

let buttonLink = document.createElement('a')
buttonLink.href = '/orderPlaced.html?'
buttonTag.appendChild(buttonLink)

buttonText = document.createTextNode('Place Order')
buttonTag.onclick = function()
{
    const session = JSON.parse(localStorage.getItem("shoplane_session") || "null")
    if(!session || session.role !== "user")
    {
        window.location.href = "auth.html"
        return
    }
    if(!itemForOrder || !itemForOrder.length)
    {
        alert("Your cart is empty.")
        return
    }
    const products = contentTitle
    const orderItems = []
    itemForOrder.forEach(function(id) {
        const product = products.find(function(entry) {
            return String(entry.id) === String(id)
        })
        if(product)
        {
            const existing = orderItems.find(function(entry) {
                return String(entry.id) === String(product.id)
            })
            if(existing) existing.quantity += 1
            else orderItems.push({
                id: product.id,
                name: product.name,
                sellerId: product.sellerId || "store",
                quantity: 1
            })
        }
    })
    const orders = JSON.parse(localStorage.getItem("shoplane_orders") || "[]")
    orders.push({
        id: "ORD-" + Date.now(),
        customerId: session.id,
        customerName: session.name,
        items: orderItems,
        total: orderItems.reduce(function(total, entry) {
            const product = products.find(function(productEntry) {
                return String(productEntry.id) === String(entry.id)
            })
            return total + (product ? product.price * entry.quantity : 0)
        }, 0),
        createdAt: new Date().toISOString()
    })
    localStorage.setItem("shoplane_orders", JSON.stringify(orders))
    document.cookie = "orderId=,counter=0"
    window.location.href = "/orderPlaced.html?"
}
//dynamicCartSection()
// console.log(dynamicCartSection());

Promise.all([
    fetch("products.json").then(function(response) {
        if (!response.ok) throw new Error("Unable to load cart products")
        return response.json()
    }),
    Promise.resolve(JSON.parse(localStorage.getItem("shoplane_seller_products") || "[]"))
])
    .then(function(results) {
        contentTitle = results[0].concat(results[1])
        let counter = 0
        let item = []
        if(document.cookie.indexOf(',counter=') >= 0)
        {
            counter = Number(document.cookie.split(',')[1].split('=')[1])
            item = document.cookie.split(',')[0].split('=')[1].trim().split(/\s+/)
            itemForOrder = item.slice(0, counter)
        }
        document.getElementById("totalItem").innerHTML = ('Total Items: ' + counter)

        let totalAmount = 0
        for(let i=0; i<counter; i++)
        {
            let itemCounter = 1
            for(let j=i+1; j<counter; j++)
            {
                if(String(item[j]) === String(item[i]))
                {
                    itemCounter += 1
                }
            }
            let product = contentTitle.find(function(entry) {
                return String(entry.id) === String(item[i])
            })
            if(product)
            {
                totalAmount += Number(product.price) * itemCounter
                dynamicCartSection(product, itemCounter)
            }
            i += (itemCounter-1)
        }
        amountUpdate(totalAmount)
    })
    .catch(function(error) {
        console.error(error)
    })




