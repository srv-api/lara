use std::collections::BTreeMap;

use laravel::auth::Authenticated;
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::models::{Product, Transaction, User};

async fn rows(user_id: &str) -> laravel::Result<Vec<Transaction>> {
    Transaction::query()
        .filter(Transaction::user_id.eq(user_id.to_owned()))
        .order_by(Transaction::transaction_date.desc())
        .limit(1000)
        .get()
        .await
}

pub async fn summary(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    let transactions = rows(&user.id).await?;
    let income: i64 = transactions
        .iter()
        .filter(|item| item.transaction_type == "income")
        .map(|item| item.amount)
        .sum();
    let expenses: i64 = transactions
        .iter()
        .filter(|item| item.transaction_type == "expense")
        .map(|item| item.amount)
        .sum();
    let income_count = transactions
        .iter()
        .filter(|item| item.transaction_type == "income")
        .count();
    let expense_count = transactions
        .iter()
        .filter(|item| item.transaction_type == "expense")
        .count();
    Ok(Json(
        json!({"success":true,"data":{"total_income":income,"total_expenses":expenses,"net_profit":income-expenses,"total_transactions":transactions.len(),"total_income_transactions":income_count,"total_expense_transactions":expense_count,"total_items_sold":0}}),
    ))
}

pub async fn sales_chart(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    let transactions = rows(&user.id).await?;
    let mut daily: BTreeMap<String, (i64, i64, i64)> = BTreeMap::new();
    for item in transactions {
        let key = item.transaction_date.to_string();
        let row = daily.entry(key).or_insert((0, 0, 0));
        if item.transaction_type == "income" {
            row.0 += item.amount
        } else {
            row.1 += item.amount
        }
        row.2 += 1;
    }
    let data:Vec<Value>=daily.into_iter().map(|(date,(income,expense,count))|json!({"date":date,"income":income,"expense":expense,"total_transactions":count})).collect();
    Ok(Json(json!({"success":true,"data":data})))
}

pub async fn transactions(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    Ok(Json(json!({"success":true,"data":rows(&user.id).await?})))
}

pub async fn expenses(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    let data = rows(&user.id)
        .await?
        .into_iter()
        .filter(|item| item.transaction_type == "expense")
        .collect::<Vec<_>>();
    Ok(Json(json!({"success":true,"data":data})))
}

pub async fn top_products(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    let products = Product::query()
        .filter(Product::user_id.eq(user.id.clone()))
        .order_by(Product::created_at.desc())
        .limit(10)
        .get()
        .await?;
    Ok(Json(json!({"success":true,"data":products})))
}
